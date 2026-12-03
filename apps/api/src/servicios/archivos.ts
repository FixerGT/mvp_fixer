import { randomUUID } from 'node:crypto'
import type { ArchivoSubido } from '@fixer/data'
import {
  PROPOSITOS_ARCHIVO,
  participaEnSolicitud,
  puedeVerArchivo,
  revisarArchivo,
  type Actor,
  type FotoServicio,
  type PropositoArchivo,
  type Solicitud,
} from '@fixer/domain'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { sinMetadatos } from '../archivos/sin-metadatos'
import { EXTENSION, tipoReal } from '../archivos/tipo-real'
import type { Ejecutor } from '../db/conexion'
import { archivos, solicitudes } from '../db/esquema'
import { esEquipo, falla, ok, SIN_PERMISO, type Dependencias, type Resultado } from './base'
import { lectorDe } from './hogares'

/**
 * Archivos: fotos del servicio, comprobantes de pago y documentos de postulaciones.
 *
 * Subida: se revisa el tipo REAL (por el contenido, no por el nombre), el tamaño (reglas del
 * dominio) y quién sube qué; a las fotos se les quitan los metadatos (ubicación, teléfono, hora).
 * El contenido va al almacén y en la base queda solo la referencia. Un archivo recién subido queda
 * «suelto» hasta que una acción lo usa (`vincularArchivo`); si nadie lo usa, la tarea de retención
 * lo borra a las 24 h.
 *
 * Descarga: nunca directa. Solo con un enlace que vence, y solo a quien le toca verlo
 * (`puedeVerArchivo` del dominio).
 */

const entradaSchema = z.object({
  proposito: z.enum(PROPOSITOS_ARCHIVO),
  nombre: z.string().trim().min(1).max(200),
  solicitudId: z.string().min(1).max(64).nullish(),
})

/** El nombre que se guarda: sin rutas ni caracteres raros, máximo 120. */
function nombreLimpio(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? 'archivo'
  return base.replace(/[^\p{L}\p{N} ._()-]/gu, '_').slice(-120) || 'archivo'
}

function aaaaMm(ahora: string) {
  return ahora.slice(0, 7)
}

async function leerSolicitud(db: Ejecutor, id: string): Promise<Solicitud | null> {
  const [f] = await db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.id, id))
  return f?.datos ?? null
}

/**
 * ¿Puede subir este archivo?
 *  - foto del servicio: la persona asignada o el equipo, para una solicitud;
 *  - comprobante: el cliente dueño o el equipo, para una solicitud;
 *  - CV: cualquiera (la postulación es pública; se limita por IP);
 *  - DPI: solo el equipo (verificación de identidad del personal).
 */
async function puedeSubir(
  db: Ejecutor,
  actor: Actor | null,
  proposito: PropositoArchivo,
  solicitudId: string | null,
): Promise<Resultado<null>> {
  if (proposito === 'cv') return solicitudId ? SIN_PERMISO : ok(null)
  if (!actor) return falla('SIN_SESION', 'Tu sesión venció. Vuelve a entrar con tu teléfono.')
  if (proposito === 'dpi') return esEquipo(actor) && !solicitudId ? ok(null) : SIN_PERMISO
  if (!solicitudId) return falla('DATOS_INVALIDOS', 'Falta el servicio.', { solicitudId: 'Falta' })
  const s = await leerSolicitud(db, solicitudId)
  if (!s || !participaEnSolicitud(s, actor)) {
    return falla('NO_ENCONTRADA', 'No encontramos el servicio.')
  }
  if (esEquipo(actor)) return ok(null)
  if (proposito === 'foto_servicio')
    return actor.tipo === 'proveedor' && s.proveedorId === actor.id ? ok(null) : SIN_PERMISO
  return actor.tipo === 'cliente' && s.clienteId === actor.id ? ok(null) : SIN_PERMISO
}

export async function subirArchivo(
  deps: Dependencias,
  actor: Actor | null,
  entrada: unknown,
  datos: Uint8Array,
): Promise<Resultado<ArchivoSubido>> {
  const p = entradaSchema.safeParse(entrada)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Revisa el archivo.', { archivo: 'Inválido' })
  const { proposito } = p.data
  const solicitudId = p.data.solicitudId ?? null
  const db = deps.conexion.db

  const permiso = await puedeSubir(db, actor, proposito, solicitudId)
  if (!permiso.ok) return permiso

  // El tipo sale del contenido. Lo que diga el navegador o el nombre no cuenta.
  const tipoMime = tipoReal(datos)
  const revision = revisarArchivo(proposito, {
    tipoMime: tipoMime ?? 'desconocido',
    tamanoBytes: datos.byteLength,
  })
  if (!tipoMime || !revision.ok) {
    const mensaje = revision.ok ? 'No reconocemos ese tipo de archivo.' : revision.mensaje
    return falla('DATOS_INVALIDOS', mensaje, { archivo: mensaje })
  }

  const limpio = sinMetadatos(tipoMime, datos)
  const ahora = deps.reloj()
  const id = deps.generarId()
  const clave = `${proposito}/${aaaaMm(ahora)}/${randomUUID()}.${EXTENSION[tipoMime]}`
  const nombre = nombreLimpio(p.data.nombre)

  await deps.almacen.guardar(clave, limpio, tipoMime)
  try {
    await db.insert(archivos).values({
      id,
      clave,
      proposito,
      tipoMime,
      tamanoBytes: limpio.byteLength,
      nombre,
      subidoPor: actor ? { tipo: actor.tipo, id: actor.id } : null,
      solicitudId,
      // El DPI no se liga a nada más: queda guardado desde ya y cuenta su retención.
      vinculadoEn: proposito === 'dpi' ? ahora : null,
      creadoEn: ahora,
    })
  } catch (e) {
    await deps.almacen.borrar(clave).catch(() => undefined)
    throw e
  }
  return ok({ archivoId: id, nombre, tipoMime, tamanoBytes: limpio.byteLength })
}

type FilaArchivo = typeof archivos.$inferSelect

/**
 * Un archivo suelto que puede ligarse a lo que lo usa (la llegada, una foto, el comprobante, la
 * postulación). Revisa que sea del propósito correcto, del mismo servicio y de quien lo subió
 * (salvo el CV, que se sube sin cuenta). No cambia nada: si la acción sale bien, se marca con
 * `marcarVinculados` en la misma transacción.
 */
export async function archivoSuelto(
  tx: Ejecutor,
  archivoId: string,
  esperado: {
    proposito: PropositoArchivo
    solicitudId: string | null
    actor: Actor | null
  },
): Promise<Resultado<FilaArchivo>> {
  const [f] = await tx
    .select()
    .from(archivos)
    .where(and(eq(archivos.id, archivoId), isNull(archivos.borradoEn)))
    .for('update')
  const mensaje = 'No encontramos el archivo. Vuelve a subirlo.'
  const invalido = falla('DATOS_INVALIDOS', mensaje, { archivo: mensaje })
  if (!f || f.proposito !== esperado.proposito || f.solicitudId !== esperado.solicitudId)
    return invalido
  if (f.vinculadoEn) return invalido
  if (esperado.proposito !== 'cv') {
    const quien = esperado.actor
    if (!quien || !f.subidoPor || f.subidoPor.tipo !== quien.tipo || f.subidoPor.id !== quien.id)
      return invalido
  }
  return ok(f)
}

export async function marcarVinculados(tx: Ejecutor, ids: string[], ahora: string) {
  if (ids.length)
    await tx.update(archivos).set({ vinculadoEn: ahora }).where(inArray(archivos.id, ids))
}

/** Enlace que vence, redondeado a 5 minutos: el mismo archivo tiene el mismo enlace un rato. */
function vencimiento(deps: Dependencias): number {
  const paso = 5 * 60_000
  return Math.ceil((deps.ahoraReal() + deps.config.archivos.enlaceMinutos * 60_000) / paso) * paso
}

async function enlaceDe(deps: Dependencias, f: FilaArchivo, base: string): Promise<string> {
  return deps.almacen.enlace(f.clave, {
    expiraEn: vencimiento(deps),
    tipoMime: f.tipoMime,
    nombre: f.nombre,
    base,
  })
}

/** Enlace que vence para abrir un archivo, si le toca verlo. */
export async function enlaceArchivo(
  deps: Dependencias,
  actor: Actor,
  archivoId: string,
  base: string,
): Promise<{ url: string } | null> {
  const lector = lectorDe(actor)
  if (!lector) return null
  const db = deps.conexion.db
  const [f] = await db
    .select()
    .from(archivos)
    .where(and(eq(archivos.id, archivoId), isNull(archivos.borradoEn)))
  if (!f) return null
  const s = f.solicitudId ? await leerSolicitud(db, f.solicitudId) : null
  if (!puedeVerArchivo(f, s, lector)) return null
  return { url: await enlaceDe(deps, f, base) }
}

/** Quien abre el enlace firmado: el contenido y cómo entregarlo. */
export async function contenidoPorClave(
  deps: Dependencias,
  clave: string,
): Promise<{ datos: Uint8Array; tipoMime: string; nombre: string } | null> {
  const [f] = await deps.conexion.db
    .select()
    .from(archivos)
    .where(and(eq(archivos.clave, clave), isNull(archivos.borradoEn)))
  if (!f) return null
  const datos = await deps.almacen.leer(clave)
  return datos ? { datos, tipoMime: f.tipoMime, nombre: f.nombre } : null
}

// ---------- fotos al leer una solicitud ----------

function fotosDe(s: Solicitud): FotoServicio[] {
  const v = s.verificacion
  return [...(v?.llegada?.fotoFachada ? [v.llegada.fotoFachada] : []), ...(v?.fotos ?? [])]
}

/**
 * Pone en `miniatura` un enlace que vence para cada foto guardada en el almacén (vacío si ya se
 * borró por retención). Quien lee la solicitud ya pasó por `participaEnSolicitud`, que es la
 * misma regla que `puedeVerArchivo` para las fotos.
 */
export async function conEnlaces<T extends Solicitud | Solicitud[] | null>(
  deps: Dependencias,
  valor: T,
  base: string,
): Promise<T> {
  if (!valor) return valor
  const lista = Array.isArray(valor) ? valor : [valor]
  const ids = [
    ...new Set(
      lista.flatMap((s) =>
        fotosDe(s)
          .map((f) => f.archivoId)
          .filter(Boolean),
      ),
    ),
  ] as string[]
  if (!ids.length) return valor
  const filas = await deps.conexion.db
    .select()
    .from(archivos)
    .where(and(inArray(archivos.id, ids), isNull(archivos.borradoEn)))
  const enlaces = new Map<string, string>()
  for (const f of filas) enlaces.set(f.id, await enlaceDe(deps, f, base))

  const conFoto = (f: FotoServicio): FotoServicio =>
    f.archivoId ? { ...f, miniatura: enlaces.get(f.archivoId) ?? '' } : f
  const una = (s: Solicitud): Solicitud => {
    const v = s.verificacion
    if (!v) return s
    return {
      ...s,
      verificacion: {
        ...v,
        llegada: v.llegada
          ? { ...v.llegada, fotoFachada: v.llegada.fotoFachada && conFoto(v.llegada.fotoFachada) }
          : v.llegada,
        fotos: v.fotos.map(conFoto),
      },
    }
  }
  return (Array.isArray(valor) ? valor.map(una) : una(valor as Solicitud)) as T
}
