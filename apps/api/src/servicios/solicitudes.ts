import type { FiltroSolicitudes, RangoFechas } from '@fixer/data'
import {
  accionSchema,
  aplicar,
  avisosDeAccion,
  codigosLlegadaPara,
  crearSolicitud as crearSolicitudDominio,
  hogarVerificado,
  nuevaSolicitudConCatalogo,
  participaEnSolicitud,
  pendientesDeVencer,
  sinSecretos,
  vistaSeguimientoPorEnlace,
  ESTADOS,
  type Actor,
  type CodigosLlegada,
  type Estado,
  type Solicitud,
} from '@fixer/domain'
import { and, asc, desc, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm'
import { z } from 'zod'
import { tokenAleatorio } from '../acceso/secretos'
import type { Ejecutor } from '../db/conexion'
import { cambioDeSolicitud } from '../eventos/difusor'
import {
  clientes,
  hogares,
  hogaresPrivado,
  idempotencia,
  proveedores,
  servicios,
  solicitudes,
} from '../db/esquema'
import { archivoSuelto, marcarVinculados } from './archivos'
import { chatAlDia, chatsAlDia } from './chat'
import { borrarSiTermino } from './en-camino'
import {
  datosInvalidos,
  esEquipo,
  falla,
  ok,
  registrarEvento,
  SIN_PERMISO,
  type Dependencias,
  type Resultado,
} from './base'
import { hogarCompleto, patron } from './hogares'
import { proveedorDeFila } from './mapeo'

/**
 * Solicitudes. Toda transición pasa por `aplicar()` del dominio (que decide si es válida y arma el
 * evento) y se guarda junto con su evento de bitácora en una sola transacción. Lo que sale hacia
 * afuera pasa siempre por `sinSecretos()`: el código y el QR de llegada solo los entrega
 * `codigosDeLlegada` al cliente dueño.
 */

const SISTEMA: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }

export function filaDeSolicitud(s: Solicitud): typeof solicitudes.$inferInsert {
  return {
    id: s.id,
    codigo: s.codigo,
    token: s.token,
    estado: s.estado,
    clienteId: s.clienteId,
    hogarId: s.hogarId,
    proveedorId: s.proveedorId,
    fecha: s.fecha,
    turno: s.turno,
    creadaEn: s.creadaEn,
    actualizadaEn: s.actualizadaEn,
    datos: s,
  }
}

export async function guardarSolicitud(db: Ejecutor, s: Solicitud) {
  const { id: _, ...cambios } = filaDeSolicitud(s)
  await db.update(solicitudes).set(cambios).where(eq(solicitudes.id, s.id))
}

export async function catalogo(db: Ejecutor) {
  const filas = await db
    .select({ datos: servicios.datos })
    .from(servicios)
    .orderBy(asc(servicios.orden))
  return filas.map((f) => f.datos)
}

/**
 * Vencimiento perezoso de la ventana de 24 h: al leer, las solicitudes «Por confirmar» cuya
 * ventana pasó se confirman solas (como en el mock). Sin tareas programadas.
 */
export async function alDia(deps: Dependencias): Promise<void> {
  const ahora = deps.reloj()
  const db = deps.conexion.db
  const candidatas = await db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.estado, 'finalizada'))
  const ids = pendientesDeVencer(
    candidatas.map((c) => c.datos),
    ahora,
  ).map((s) => s.id)
  const cambiaron: Solicitud[] = []
  for (const id of ids) {
    await db.transaction(async (tx) => {
      const [f] = await tx
        .select({ datos: solicitudes.datos })
        .from(solicitudes)
        .where(eq(solicitudes.id, id))
        .for('update')
      if (!f) return
      const r = aplicar(
        f.datos,
        { tipo: 'vencer_ventana' },
        {
          actor: SISTEMA,
          ahora,
          config: deps.fixo,
          solicitudes: [],
          proveedores: [],
          servicios: await catalogo(tx),
        },
      )
      if (!r.ok) return
      await guardarSolicitud(tx, r.valor.solicitud)
      await registrarEvento(tx, deps.generarId(), r.valor.evento)
      await chatAlDia(tx, deps, r.valor.solicitud)
      cambiaron.push(r.valor.solicitud)
    })
  }
  // Chats que se cierran por plazo y mensajes que pasaron la retención.
  cambiaron.push(...(await chatsAlDia(deps)))
  for (const s of cambiaron) deps.difusor.publicar(cambioDeSolicitud(s))
}

export async function crearSolicitud(
  deps: Dependencias,
  actor: Actor,
  input: unknown,
): Promise<Resultado<Solicitud>> {
  const db = deps.conexion.db
  const p = nuevaSolicitudConCatalogo(input, await catalogo(db))
  if (!p.ok) return falla('DATOS_INVALIDOS', p.mensaje)
  if (actor.tipo !== 'cliente')
    return falla('SIN_PERMISO', 'Solo el cliente puede crear solicitudes.')
  const ahora = deps.reloj()

  return db.transaction(async (tx) => {
    const hogar = await hogarCompleto(tx, p.data.hogarId)
    if (!hogar || hogar.clienteId !== actor.id)
      return falla('NO_ENCONTRADA', 'No encontramos esa casa.')

    // La clave de idempotencia es por cliente: otro cliente no puede «adivinar» la solicitud ajena.
    const clave = `solicitud:${actor.id}:${p.data.idempotencyKey}`
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${clave}))`)
    const [previa] = await tx.select().from(idempotencia).where(eq(idempotencia.clave, clave))
    if (previa) {
      const [s] = await tx
        .select({ datos: solicitudes.datos })
        .from(solicitudes)
        .where(eq(solicitudes.id, previa.entidadId))
      if (s) return ok(sinSecretos(s.datos))
    }

    const n = await siguienteNumero(tx)
    const hogarSnapshot = {
      tipo: hogar.tipo,
      habitaciones: hogar.habitaciones,
      banos: hogar.banos,
      niveles: hogar.niveles,
      mascotas: hogar.mascotas,
      municipioId: hogar.ubicacion.municipioId,
      zona: hogar.ubicacion.zona,
    }
    const { solicitud, evento } = crearSolicitudDominio(
      p.data,
      {
        id: deps.generarId(),
        codigo: `FX-${String(n).padStart(4, '0')}`,
        token: tokenAleatorio(18),
      },
      { actor, ahora, clienteId: actor.id, hogarSnapshot },
    )
    await tx.insert(solicitudes).values(filaDeSolicitud(solicitud))
    await tx
      .insert(idempotencia)
      .values({ clave, entidad: 'solicitud', entidadId: solicitud.id, creadaEn: ahora })
    await registrarEvento(tx, deps.generarId(), evento)
    return ok(sinSecretos(solicitud))
  })
}

/** Siguiente número del código visible (FX-0001), con la secuencia de la base. */
export async function siguienteNumero(db: Ejecutor): Promise<number> {
  // PGlite y node-postgres devuelven `{ rows }`; el tipo genérico de Drizzle no lo sabe.
  const r = (await db.execute(
    sql`select nextval('solicitud_codigo_seq')::int as n`,
  )) as unknown as { rows: { n: number }[] }
  return Number(r.rows[0]?.n)
}

export async function leerSolicitud(db: Ejecutor, id: string): Promise<Solicitud | null> {
  const [f] = await db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.id, id))
  return f?.datos ?? null
}

/** La solicitud, sin secretos, si quien pregunta participa en ella. */
export async function obtenerSolicitud(
  deps: Dependencias,
  actor: Actor,
  id: string,
): Promise<Solicitud | null> {
  await alDia(deps)
  const s = await leerSolicitud(deps.conexion.db, id)
  return s && participaEnSolicitud(s, actor) ? sinSecretos(s) : null
}

/** Enlace de seguimiento: cualquiera con el token, sin ubicaciones ni fotos. */
export async function obtenerPorToken(
  deps: Dependencias,
  token: string,
): Promise<Solicitud | null> {
  if (!token || token.length > 128) return null
  await alDia(deps)
  const [f] = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.token, token))
  return f ? vistaSeguimientoPorEnlace(sinSecretos(f.datos)) : null
}

/** Bandeja del equipo. Busca por código, nombre o teléfono del cliente, dirección o municipio. */
export async function listarSolicitudes(
  deps: Dependencias,
  actor: Actor,
  filtro: FiltroSolicitudes,
): Promise<Solicitud[]> {
  if (!esEquipo(actor)) return []
  await alDia(deps)
  const estados = (filtro.estados ?? []).filter((e): e is Estado =>
    (ESTADOS as readonly string[]).includes(e),
  )
  const texto = filtro.texto?.trim()
  const filas = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .leftJoin(clientes, eq(clientes.id, solicitudes.clienteId))
    .leftJoin(hogaresPrivado, eq(hogaresPrivado.hogarId, solicitudes.hogarId))
    .leftJoin(hogares, eq(hogares.id, solicitudes.hogarId))
    .where(
      and(
        estados.length ? inArray(solicitudes.estado, estados) : undefined,
        texto
          ? sql`concat_ws(' ', ${solicitudes.codigo}, ${clientes.nombre}, ${clientes.telefono}, ${hogaresPrivado.direccion}, ${hogares.municipioId}) ilike ${patron(texto)}`
          : undefined,
      ),
    )
    .orderBy(asc(solicitudes.creadaEn))
  return filas.map((f) => sinSecretos(f.datos))
}

export async function listarSolicitudesDeCliente(
  deps: Dependencias,
  actor: Actor,
  clienteId: string,
): Promise<Solicitud[]> {
  if (!esEquipo(actor) && !(actor.tipo === 'cliente' && actor.id === clienteId)) return []
  await alDia(deps)
  const filas = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.clienteId, clienteId))
    .orderBy(desc(solicitudes.creadaEn))
  return filas.map((f) => sinSecretos(f.datos))
}

export async function listarServiciosDeProveedor(
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
  rango: RangoFechas,
): Promise<Solicitud[]> {
  if (!esEquipo(actor) && !(actor.tipo === 'proveedor' && actor.id === proveedorId)) return []
  await alDia(deps)
  const filas = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(
      and(
        eq(solicitudes.proveedorId, proveedorId),
        gte(solicitudes.fecha, rango.desde),
        lte(solicitudes.fecha, rango.hasta),
        ne(solicitudes.estado, 'cancelada'),
      ),
    )
    .orderBy(asc(solicitudes.fecha))
  return filas.map((f) => sinSecretos(f.datos))
}

export async function obtenerServicioParaProveedor(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
  proveedorId: string,
): Promise<Solicitud | null> {
  if (!esEquipo(actor) && !(actor.tipo === 'proveedor' && actor.id === proveedorId)) return null
  const s = await obtenerSolicitud(deps, actor, solicitudId)
  return s && s.proveedorId === proveedorId ? s : null
}

type AccionValidada = z.output<typeof accionSchema>

/**
 * Las fotos y el comprobante llegan como referencia a un archivo ya subido. Se revisa que sea
 * del propósito, del servicio y de quien lo subió, y se toman el tipo y el tamaño reales. La
 * miniatura nunca se guarda: al leer, se pone un enlace que vence.
 */
async function conArchivos(
  tx: Ejecutor,
  accion: AccionValidada,
  s: Solicitud,
  actor: Actor,
): Promise<Resultado<{ accion: AccionValidada; archivoIds: string[] }>> {
  if (accion.tipo === 'registrar_llegada' || accion.tipo === 'subir_foto') {
    const { foto } = accion
    if (!foto.archivoId) {
      const mensaje = 'No pudimos guardar la foto. Tómala otra vez.'
      return falla('DATOS_INVALIDOS', mensaje, { foto: mensaje })
    }
    const f = await archivoSuelto(tx, foto.archivoId, {
      proposito: 'foto_servicio',
      solicitudId: s.id,
      actor,
    })
    if (!f.ok) return f
    const tipoMime = f.valor.tipoMime === 'image/webp' ? 'image/webp' : 'image/jpeg'
    return ok({
      accion: { ...accion, foto: { ...foto, tipoMime, miniatura: '' } },
      archivoIds: [foto.archivoId],
    })
  }
  if (accion.tipo === 'subir_comprobante' && accion.archivo.archivoId) {
    const { archivo } = accion
    const f = await archivoSuelto(tx, archivo.archivoId!, {
      proposito: 'comprobante',
      solicitudId: s.id,
      actor,
    })
    if (!f.ok) return f
    return ok({
      accion: {
        ...accion,
        archivo: {
          ...archivo,
          tipoMime: f.valor.tipoMime as typeof archivo.tipoMime,
          tamanoBytes: f.valor.tamanoBytes,
        },
      },
      archivoIds: [archivo.archivoId!],
    })
  }
  return ok({ accion, archivoIds: [] })
}

/**
 * Ejecuta una acción de la máquina de estados con `aplicar()` y guarda, en una sola transacción,
 * la solicitud, su evento, los archivos que usa, el chat al día, el «en camino» y los avisos.
 */
export async function ejecutar(
  deps: Dependencias,
  actor: Actor,
  id: string,
  accionInput: unknown,
): Promise<Resultado<Solicitud>> {
  const p = accionSchema.safeParse(accionInput)
  if (!p.success) return datosInvalidos(p.error, 'Revisa los datos')
  // `vencer_ventana` es del sistema: nadie la pide desde afuera.
  if (p.data.tipo === 'vencer_ventana') return SIN_PERMISO
  const ahora = deps.reloj()

  const r = await deps.conexion.db.transaction(async (tx) => {
    const [f] = await tx
      .select({ datos: solicitudes.datos })
      .from(solicitudes)
      .where(eq(solicitudes.id, id))
      .for('update')
    if (!f) return falla('NO_ENCONTRADA', 'No encontramos la solicitud.')
    const s = f.datos
    // `puede()` revisa el rol; esto revisa que sea su solicitud (cliente dueño, persona asignada o equipo).
    if (!participaEnSolicitud(s, actor))
      return falla('NO_ENCONTRADA', 'No encontramos la solicitud.')

    const conArch = await conArchivos(tx, p.data, s, actor)
    if (!conArch.ok) return conArch
    const { accion, archivoIds } = conArch.valor

    const hogar = await hogarCompleto(tx, s.hogarId)
    const delDia = await tx
      .select({ datos: solicitudes.datos })
      .from(solicitudes)
      .where(eq(solicitudes.fecha, s.fecha))
    const listaProveedores = (await tx.select().from(proveedores)).map(proveedorDeFila)
    const r = aplicar(s, accion, {
      actor,
      ahora,
      config: deps.fixo,
      solicitudes: delDia.map((x) => x.datos),
      proveedores: listaProveedores,
      servicios: await catalogo(tx),
      hogarCoordenadas: hogar?.privado.coordenadas ?? null,
      hogarVerificado: hogarVerificado(hogar),
    })
    if (!r.ok) {
      // Algunos rechazos se guardan igual (p. ej. un código incorrecto suma un intento).
      const { persistir, ...error } = r.error
      if (persistir) {
        await guardarSolicitud(tx, persistir.solicitud)
        await registrarEvento(tx, deps.generarId(), persistir.evento)
        return { ok: false as const, error, cambio: { antes: s, despues: persistir.solicitud } }
      }
      return { ok: false as const, error }
    }
    const nueva = r.valor.solicitud
    await guardarSolicitud(tx, nueva)
    await registrarEvento(tx, deps.generarId(), r.valor.evento)
    await marcarVinculados(tx, archivoIds, ahora)
    await chatAlDia(tx, deps, nueva)
    await borrarSiTermino(tx, nueva)
    const personal = nueva.proveedorId
      ? (listaProveedores.find((x) => x.id === nueva.proveedorId)?.nombre ?? null)
      : null
    await deps.notificador.enviar(tx, avisosDeAccion(accion.tipo, s, nueva, personal), {
      ahora,
      generarId: deps.generarId,
    })
    return { ok: true as const, valor: sinSecretos(nueva), cambio: { antes: s, despues: nueva } }
  })

  if ('cambio' in r && r.cambio) {
    deps.difusor.publicar(cambioDeSolicitud(r.cambio.despues, 'solicitud', r.cambio.antes))
  }
  return r.ok ? ok(r.valor) : { ok: false, error: r.error }
}

/** Código de 4 dígitos y QR: solo al cliente dueño, el día del servicio (regla del dominio). */
export async function codigosDeLlegada(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<CodigosLlegada | null> {
  const s = await leerSolicitud(deps.conexion.db, solicitudId)
  return s ? codigosLlegadaPara(s, actor, deps.reloj()) : null
}
