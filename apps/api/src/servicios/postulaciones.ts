import type { FiltroPostulaciones } from '@fixer/data'
import {
  ETAPAS_POSTULACION,
  agregarNotaPostulacion as agregarNotaDominio,
  decidirVerificacion as decidirVerificacionDominio,
  PUNTOS_VERIFICACION,
  aleatorioReferencia,
  crearPostulacion as crearPostulacionDominio,
  eventoProveedorAprobado,
  hoyEnGuatemala,
  moverPostulacion as moverDominio,
  nuevaPostulacionSchema,
  estadoPropioDe,
  postulacionParaQuienLaEnvio,
  proveedorDesdePostulacion,
  puedeGestionarPostulaciones,
  referenciaPostulacion,
  type Actor,
  type EtapaPostulacion,
  type EstadoPostulacionPropio,
  type Postulacion,
} from '@fixer/domain'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { Ejecutor } from '../db/conexion'
import { idempotencia, postulaciones, proveedores } from '../db/esquema'
import { archivoSuelto, marcarVinculados } from './archivos'
import {
  datosInvalidos,
  esEquipo,
  falla,
  ok,
  registrarEvento,
  type Dependencias,
  type Resultado,
} from './base'
import { patron } from './hogares'

/**
 * Postulaciones de personas que quieren trabajar con Fixer. La persona se postula sin cuenta (el
 * formulario es público y se limita por IP); el equipo las revisa, anota y mueve por etapas. Al
 * aprobar, nace la persona del personal en la misma transacción. Reglas del dominio.
 */

const SOLO_EQUIPO = falla('SIN_PERMISO', 'Solo el equipo puede ver y mover postulaciones.')

function fila(p: Postulacion): typeof postulaciones.$inferInsert {
  return {
    id: p.id,
    referencia: p.referencia,
    etapa: p.etapa,
    telefono: p.telefono,
    creadaEn: p.creadaEn,
    actualizadaEn: p.actualizadaEn,
    datos: p,
  }
}

async function leer(db: Ejecutor, id: string, bloquear = false): Promise<Postulacion | null> {
  const q = db
    .select({ datos: postulaciones.datos })
    .from(postulaciones)
    .where(eq(postulaciones.id, id))
  const [f] = bloquear ? await q.for('update') : await q
  return f?.datos ?? null
}

export async function crearPostulacion(
  deps: Dependencias,
  entrada: unknown,
): Promise<Resultado<Postulacion>> {
  const p = nuevaPostulacionSchema.safeParse(entrada)
  if (!p.success) return datosInvalidos(p.error, 'Revisa los datos del formulario.')
  const ahora = deps.reloj()

  return deps.conexion.db.transaction(async (tx) => {
    const clave = `postulacion:${p.data.idempotencyKey}`
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${clave}))`)
    const [previa] = await tx.select().from(idempotencia).where(eq(idempotencia.clave, clave))
    if (previa) {
      const existente = await leer(tx, previa.entidadId)
      if (existente) return ok(postulacionParaQuienLaEnvio(existente))
    }

    // El CV ya se subió aparte (sin cuenta): aquí solo se liga.
    const cvId = p.data.cv?.archivoId ?? null
    if (cvId) {
      const f = await archivoSuelto(tx, cvId, { proposito: 'cv', solicitudId: null, actor: null })
      if (!f.ok) return f
    }

    // La referencia es corta (4 letras por día): si choca, se pide otra.
    let referencia = ''
    for (let i = 0; i < 8 && !referencia; i++) {
      const r = referenciaPostulacion(hoyEnGuatemala(new Date(ahora)), aleatorioReferencia())
      const [usada] = await tx
        .select({ id: postulaciones.id })
        .from(postulaciones)
        .where(eq(postulaciones.referencia, r))
      if (!usada) referencia = r
    }
    if (!referencia) return falla('ERROR_SERVIDOR', 'Intenta de nuevo en un momento.')

    const { postulacion, evento } = crearPostulacionDominio(p.data, {
      id: deps.generarId(),
      ahora,
      referencia,
    })
    await tx.insert(postulaciones).values(fila(postulacion))
    await tx
      .insert(idempotencia)
      .values({ clave, entidad: 'postulacion', entidadId: postulacion.id, creadaEn: ahora })
    await registrarEvento(tx, deps.generarId(), evento)
    if (cvId) await marcarVinculados(tx, [cvId], ahora)
    return ok(postulacion)
  })
}

/** Lo que ve quien se postuló. El teléfono ya salió de su sesión. */
export async function estadoPropio(
  deps: Dependencias,
  telefono: string,
): Promise<Resultado<EstadoPostulacionPropio>> {
  const filas = await deps.conexion.db
    .select({ datos: postulaciones.datos })
    .from(postulaciones)
    .where(eq(postulaciones.telefono, telefono))
  if (filas.length === 0) {
    return falla('NO_ENCONTRADA', 'No encontramos una postulación con este teléfono.')
  }
  return ok(estadoPropioDe(filas.map((f) => f.datos)))
}

const etapasSchema = z.array(z.enum(ETAPAS_POSTULACION))

/** Más nuevas primero. Busca por nombre, teléfono, referencia, municipio o texto. Solo el equipo. */
export async function listarPostulaciones(
  deps: Dependencias,
  actor: Actor,
  filtro: FiltroPostulaciones,
): Promise<Postulacion[]> {
  if (!esEquipo(actor)) return []
  const etapas = etapasSchema.safeParse(filtro.etapas ?? []).data ?? []
  const texto = filtro.texto?.trim()
  const filas = await deps.conexion.db
    .select({ datos: postulaciones.datos })
    .from(postulaciones)
    .where(
      and(
        etapas.length ? inArray(postulaciones.etapa, etapas) : undefined,
        texto
          ? sql`concat_ws(' ', ${postulaciones.datos}->>'nombre', ${postulaciones.telefono}, ${postulaciones.referencia}, ${postulaciones.datos}->>'municipioId', ${postulaciones.datos}->>'sobreTi') ilike ${patron(texto)}`
          : undefined,
      ),
    )
    .orderBy(desc(postulaciones.creadaEn))
  return filas.map((f) => f.datos)
}

export async function obtenerPostulacion(
  deps: Dependencias,
  actor: Actor,
  id: string,
): Promise<Postulacion | null> {
  if (!esEquipo(actor)) return null
  return leer(deps.conexion.db, id)
}

const moverSchema = z.object({
  etapa: z.enum(ETAPAS_POSTULACION),
  nota: z.string().max(1000).optional(),
  motivoRechazo: z.string().max(500).optional(),
})

export async function moverPostulacion(
  deps: Dependencias,
  actor: Actor,
  id: string,
  entrada: unknown,
): Promise<Resultado<Postulacion>> {
  if (!puedeGestionarPostulaciones(actor)) return SOLO_EQUIPO
  const m = moverSchema.safeParse(entrada)
  if (!m.success) return datosInvalidos(m.error)
  const etapa: EtapaPostulacion = m.data.etapa
  const ahora = deps.reloj()

  return deps.conexion.db.transaction(async (tx) => {
    const p = await leer(tx, id, true)
    if (!p) return falla('NO_ENCONTRADA', 'No encontramos la postulación.')
    const r = moverDominio(p, etapa, {
      actor,
      ahora,
      motivoRechazo: m.data.motivoRechazo,
      nota: m.data.nota,
    })
    if (!r.ok) return falla('ESTADO_INVALIDO', r.error)

    // Al aprobar nace la persona del personal, con el teléfono de la postulación.
    let final = r.valor.postulacion
    if (etapa === 'aprobada') {
      const [otro] = await tx
        .select({ id: proveedores.id })
        .from(proveedores)
        .where(eq(proveedores.telefono, p.telefono))
      if (otro) {
        const mensaje = 'Ya hay una persona del personal con ese teléfono.'
        return falla('DATOS_INVALIDOS', mensaje, { telefono: mensaje })
      }
      const proveedor = proveedorDesdePostulacion(final, deps.generarId(), ahora)
      final = { ...final, proveedorId: proveedor.id }
      await tx.insert(proveedores).values(proveedor)
      await tx.update(postulaciones).set(fila(final)).where(eq(postulaciones.id, id))
      await registrarEvento(tx, deps.generarId(), r.valor.evento)
      await registrarEvento(tx, deps.generarId(), eventoProveedorAprobado(proveedor, actor, ahora))
      return ok(final)
    }
    await tx.update(postulaciones).set(fila(final)).where(eq(postulaciones.id, id))
    await registrarEvento(tx, deps.generarId(), r.valor.evento)
    return ok(final)
  })
}

const decisionSchema = z.object({
  estado: z.enum(['aprobado', 'rechazado']),
  nota: z.string().max(500).optional(),
  archivoId: z.string().min(1).max(64).nullish(),
  referenciasConfirmadas: z.number().int().min(0).max(10).optional(),
})

export async function decidirVerificacion(
  deps: Dependencias,
  actor: Actor,
  id: string,
  punto: string,
  entrada: unknown,
): Promise<Resultado<Postulacion>> {
  if (!puedeGestionarPostulaciones(actor)) return SOLO_EQUIPO
  const pt = z.enum(PUNTOS_VERIFICACION).safeParse(punto)
  if (!pt.success) return falla('DATOS_INVALIDOS', 'Ese punto no existe.', { punto: 'Ese punto no existe.' })
  const d = decisionSchema.safeParse(entrada)
  if (!d.success) return datosInvalidos(d.error)
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const p = await leer(tx, id, true)
    if (!p) return falla('NO_ENCONTRADA', 'No encontramos la postulación.')
    const r = decidirVerificacionDominio(p, pt.data, d.data, { actor, ahora })
    if (!r.ok) return falla('ESTADO_INVALIDO', r.error)
    await tx.update(postulaciones).set(fila(r.valor.postulacion)).where(eq(postulaciones.id, id))
    await registrarEvento(tx, deps.generarId(), r.valor.evento)
    return ok(r.valor.postulacion)
  })
}

export async function agregarNota(
  deps: Dependencias,
  actor: Actor,
  id: string,
  entrada: unknown,
): Promise<Resultado<Postulacion>> {
  if (!puedeGestionarPostulaciones(actor)) return SOLO_EQUIPO
  const texto = (entrada as { texto?: unknown } | null)?.texto
  if (typeof texto !== 'string')
    return falla('DATOS_INVALIDOS', 'Escribe la nota.', { texto: 'Escribe la nota.' })
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const p = await leer(tx, id, true)
    if (!p) return falla('NO_ENCONTRADA', 'No encontramos la postulación.')
    const r = agregarNotaDominio(p, texto, { actor, ahora })
    if (!r.ok) return falla(r.error.codigo, r.error.mensaje)
    await tx.update(postulaciones).set(fila(r.valor.postulacion)).where(eq(postulaciones.id, id))
    await registrarEvento(tx, deps.generarId(), r.valor.evento)
    return ok(r.valor.postulacion)
  })
}
