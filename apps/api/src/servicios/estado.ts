import { modos, pedidoRapido, personal, type EstadoDemo } from '@fixer/data/pasos'
import {
  elegidaPorAsignar,
  hoyEnGuatemala,
  modoDe,
  ofrecimientosPorVencer,
  publicacionesPorCerrar,
  situacionRapido,
  visitasPorCrear,
  type EventoNuevo,
  type Favorita,
  type Solicitud,
} from '@fixer/domain'
import { asc, eq, sql } from 'drizzle-orm'
import { tokenAleatorio } from '../acceso/secretos'
import type { Ejecutor } from '../db/conexion'
import {
  clientes,
  disponibilidades,
  favoritas,
  hogares,
  hogaresPrivado,
  preferenciasHogar,
  proveedores,
  recurrencias,
  reputaciones,
  servicios,
  solicitudes,
} from '../db/esquema'
import { cambioDeSolicitud } from '../eventos/difusor'
import { chatAlDia } from './chat'
import { registrarEvento, type Dependencias } from './base'
import { clienteDeFila, hogarDeFilas, proveedorDeFila } from './mapeo'

/**
 * Puente entre la base y los pasos del dominio (`@fixer/data/pasos`): lee lo que las reglas
 * necesitan, deja que ellas decidan y guarda solo lo que cambió, con sus eventos de bitácora,
 * en una sola transacción. Aquí no hay reglas del negocio.
 *
 * Privacidad: de las casas solo se traen los datos que usan las reglas (zona, pin, verificación).
 * La dirección, las referencias y el acceso no se leen: no hacen falta y no deben salir.
 */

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

/** Casas sin dirección, referencias ni acceso: lo que usan las reglas y nada más. */
async function hogaresParaReglas(db: Ejecutor): Promise<EstadoDemo['hogares']> {
  const filas = await db
    .select({
      hogar: hogares,
      lat: hogaresPrivado.lat,
      lng: hogaresPrivado.lng,
    })
    .from(hogares)
    .innerJoin(hogaresPrivado, eq(hogaresPrivado.hogarId, hogares.id))
    .orderBy(asc(hogares.creadaEn))
  return filas.map((f) =>
    hogarDeFilas(f.hogar, {
      hogarId: f.hogar.id,
      direccion: '',
      referencias: '',
      acceso: { tipo: 'directo', instrucciones: '' },
      lat: f.lat,
      lng: f.lng,
      personasDeConfianza: [],
    }),
  )
}

/**
 * El estado que las reglas esperan, leído de la base. Con `bloquear`, las solicitudes quedan
 * bloqueadas hasta que termine la transacción: nadie las cambia entre leer y guardar.
 * `contador` y `bitacora` van vacíos: los códigos salen de la secuencia y la bitácora se lee
 * aparte, solo donde hace falta.
 */
export async function cargarEstado(db: Ejecutor, bloquear = false): Promise<EstadoDemo> {
  const consulta = db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .orderBy(asc(solicitudes.creadaEn), asc(solicitudes.id))
  const filasSolicitudes = bloquear ? await consulta.for('update') : await consulta
  const [
    proveedoresFilas,
    catalogoServicios,
    clientesFilas,
    casas,
    reputacionesFilas,
    disponibilidadesFilas,
    preferenciasFilas,
    favoritasFilas,
    recurrenciasFilas,
  ] = await Promise.all([
    db.select().from(proveedores).orderBy(asc(proveedores.id)),
    catalogo(db),
    db.select().from(clientes).orderBy(asc(clientes.creadoEn)),
    hogaresParaReglas(db),
    db.select().from(reputaciones),
    db.select().from(disponibilidades),
    db.select().from(preferenciasHogar),
    db.select().from(favoritas),
    db.select().from(recurrencias).orderBy(asc(recurrencias.id)),
  ])
  const favoritasPorCliente: Record<string, Favorita[]> = {}
  for (const f of favoritasFilas.sort((a, b) => a.datos.desde.localeCompare(b.datos.desde))) {
    ;(favoritasPorCliente[f.clienteId] ??= []).push(f.datos)
  }
  return {
    version: 1,
    contador: 0,
    solicitudes: filasSolicitudes.map((f) => f.datos),
    proveedores: proveedoresFilas.map(proveedorDeFila),
    usuarios: [],
    servicios: catalogoServicios,
    bitacora: [],
    idempotencia: {},
    clientes: clientesFilas.map(clienteDeFila),
    hogares: casas,
    reputaciones: Object.fromEntries(reputacionesFilas.map((f) => [f.proveedorId, f.datos])),
    disponibilidades: Object.fromEntries(disponibilidadesFilas.map((f) => [f.proveedorId, f.datos])),
    preferenciasHogar: preferenciasFilas.map((f) => f.datos),
    favoritas: favoritasPorCliente,
    recurrencias: recurrenciasFilas.map((f) => f.datos),
  }
}

/**
 * Guarda lo que un paso cambió comparando con el estado de antes (los pasos solo reemplazan lo
 * que cambia, así que una referencia distinta es un cambio). Devuelve las solicitudes tocadas.
 */
export async function guardarDiferencias(
  tx: Ejecutor,
  antes: EstadoDemo,
  despues: EstadoDemo,
): Promise<Solicitud[]> {
  const previas = new Map(antes.solicitudes.map((s) => [s.id, s]))
  const tocadas: Solicitud[] = []
  for (const s of despues.solicitudes) {
    const previa = previas.get(s.id)
    if (previa === s) continue
    if (previa) await guardarSolicitud(tx, s)
    else await tx.insert(solicitudes).values(filaDeSolicitud(s))
    tocadas.push(s)
  }

  const prefPrevias = new Map((antes.preferenciasHogar ?? []).map((p) => [p.hogarId, p]))
  for (const p of despues.preferenciasHogar ?? []) {
    if (prefPrevias.get(p.hogarId) === p) continue
    await tx
      .insert(preferenciasHogar)
      .values({ hogarId: p.hogarId, clienteId: p.clienteId, datos: p })
      .onConflictDoUpdate({ target: preferenciasHogar.hogarId, set: { datos: p } })
  }

  const clientesConFavoritas = new Set([
    ...Object.keys(antes.favoritas ?? {}),
    ...Object.keys(despues.favoritas ?? {}),
  ])
  for (const clienteId of clientesConFavoritas) {
    const a = antes.favoritas?.[clienteId]
    const d = despues.favoritas?.[clienteId]
    if (a === d) continue
    await tx.delete(favoritas).where(eq(favoritas.clienteId, clienteId))
    for (const f of d ?? [])
      await tx.insert(favoritas).values({ clienteId, proveedorId: f.proveedorId, datos: f })
  }

  const recPrevias = new Map((antes.recurrencias ?? []).map((r) => [r.id, r]))
  for (const r of despues.recurrencias ?? []) {
    if (recPrevias.get(r.id) === r) continue
    const fila = {
      clienteId: r.clienteId,
      hogarId: r.hogarId,
      estado: r.estado,
      proximaFecha: r.proximaFecha,
      datos: r,
    }
    await tx
      .insert(recurrencias)
      .values({ id: r.id, ...fila })
      .onConflictDoUpdate({ target: recurrencias.id, set: fila })
  }

  for (const [proveedorId, d] of Object.entries(despues.disponibilidades ?? {})) {
    if (antes.disponibilidades?.[proveedorId] === d) continue
    await tx
      .insert(disponibilidades)
      .values({ proveedorId, datos: d })
      .onConflictDoUpdate({ target: disponibilidades.proveedorId, set: { datos: d } })
  }
  return tocadas
}

/** Lo que devuelve un paso del mock (`modos`, `pedidoRapido`, `personal`). */
export interface PasoDeEstado<T> {
  estado: EstadoDemo | null
  eventos: EventoNuevo[]
  resultado: { ok: true; valor: T } | { ok: false; error: import('@fixer/data').ErrorRepo }
}

/** Una sola escritura a la vez sobre lo que comparten los pasos (la base la serializa). */
export async function bloquearPasos(tx: Ejecutor): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('fixer:pasos'))`)
}

/**
 * Corre un paso del dominio sobre el estado de la base y guarda lo que cambió: solicitudes,
 * datos del paso, eventos de bitácora y el chat al día de las solicitudes tocadas. Avisa a las
 * conexiones en vivo al terminar.
 */
export async function correrPaso<T>(
  deps: Dependencias,
  paso: (e: EstadoDemo) => PasoDeEstado<T>,
): Promise<PasoDeEstado<T>['resultado']> {
  const r = await deps.conexion.db.transaction(async (tx) => {
    await bloquearPasos(tx)
    const e = await cargarEstado(tx, true)
    const p = paso(e)
    if (!p.estado) return { resultado: p.resultado, tocadas: [] as Solicitud[], previas: e.solicitudes }
    const tocadas = await guardarDiferencias(tx, e, p.estado)
    for (const ev of p.eventos) await registrarEvento(tx, deps.generarId(), ev)
    for (const s of tocadas) await chatAlDia(tx, deps, s)
    return { resultado: p.resultado, tocadas, previas: e.solicitudes }
  })
  const previas = new Map(r.previas.map((s) => [s.id, s]))
  for (const s of r.tocadas) deps.difusor.publicar(cambioDeSolicitud(s, 'solicitud', previas.get(s.id)))
  return r.resultado
}

/** Siguiente número del código visible (FX-0001), con la secuencia de la base. */
export async function siguienteNumero(db: Ejecutor): Promise<number> {
  // PGlite y node-postgres devuelven `{ rows }`; el tipo genérico de Drizzle no lo sabe.
  const r = (await db.execute(
    sql`select nextval('solicitud_codigo_seq')::int as n`,
  )) as unknown as { rows: { n: number }[] }
  return Number(r.rows[0]?.n)
}

/**
 * «Fixer elige», «Con ofertas» y limpiezas fijas al leer, como el mock: ofrecimientos sin
 * respuesta que pasan a la siguiente persona, publicaciones sin ofertas que se cierran, la persona
 * elegida que se asigna en cuanto el pago y la casa lo permiten, y las visitas de las limpiezas
 * fijas que ya tocan. Solo abre una transacción si de verdad hay algo pendiente.
 */
export async function modosAlDia(deps: Dependencias): Promise<void> {
  const db = deps.conexion.db
  const ahora = deps.reloj()
  const hoy = hoyEnGuatemala(new Date(ahora))
  const sols = (await db.select({ datos: solicitudes.datos }).from(solicitudes)).map((f) => f.datos)
  const recs = (await db.select({ datos: recurrencias.datos }).from(recurrencias)).map(
    (f) => f.datos,
  )
  const visitasPendientes = recs.filter(
    (r) => visitasPorCrear(r, hoy, deps.fixo).proximaFecha !== r.proximaFecha,
  )
  const hayPendiente =
    visitasPendientes.length > 0 ||
    ofrecimientosPorVencer(sols, ahora).length > 0 ||
    publicacionesPorCerrar(sols, ahora).length > 0 ||
    sols.some((s) => elegidaPorAsignar(s) != null) ||
    (deps.fixo.modos.rapido.ofrecerAutomatico &&
      sols.some(
        (s) =>
          modoDe(s) === 'rapido' &&
          s.estado === 'confirmada' &&
          situacionRapido(s) === 'por_ofrecer',
      ))
  if (!hayPendiente) return

  const r = await db.transaction(async (tx) => {
    await bloquearPasos(tx)
    const e = await cargarEstado(tx, true)
    // Un número de la secuencia por cada visita que se va a crear.
    const codigos: string[] = []
    for (const rec of e.recurrencias ?? []) {
      const { fechas, proximaFecha } = visitasPorCrear(rec, hoy, deps.fixo)
      if (proximaFecha === rec.proximaFecha) continue
      for (let i = 0; i < fechas.length; i++)
        codigos.push(`FX-${String(await siguienteNumero(tx)).padStart(4, '0')}`)
    }
    let actual = e
    const eventos: EventoNuevo[] = []
    const visitas = pedidoRapido.recurrenciasAlDia(actual, ahora, deps.fixo, {
      id: () => deps.generarId(),
      token: () => tokenAleatorio(18),
      codigo: () => codigos.shift() ?? `FX-${deps.generarId().slice(0, 8)}`,
    })
    if (visitas?.estado) {
      actual = visitas.estado
      eventos.push(...visitas.eventos)
    }
    const m = modos.modosAlDia(actual, ahora, deps.fixo)
    if (m?.estado) {
      actual = m.estado
      eventos.push(...m.eventos)
    }
    if (actual === e) return { tocadas: [] as Solicitud[], previas: e.solicitudes }
    const tocadas = await guardarDiferencias(tx, e, actual)
    for (const ev of eventos) await registrarEvento(tx, deps.generarId(), ev)
    for (const s of tocadas) await chatAlDia(tx, deps, s)
    return { tocadas, previas: e.solicitudes }
  })
  const previas = new Map(r.previas.map((s) => [s.id, s]))
  for (const s of r.tocadas) deps.difusor.publicar(cambioDeSolicitud(s, 'solicitud', previas.get(s.id)))
}

/** Disponibilidad de todo el personal (la guardada o la de por defecto), para las reglas. */
export const disponibilidadesDe = (e: EstadoDemo, ahora: string) =>
  personal.disponibilidadesEn(e, ahora)

/**
 * Una lectura sobre el estado de la base. Antes pone al día lo que vence al leer (ventana de
 * 24 h, modos, limpiezas fijas y chats), como el mock.
 */
export async function leerConEstado<T>(
  deps: Dependencias,
  alDia: (deps: Dependencias) => Promise<void>,
  f: (e: EstadoDemo, ahora: string) => T,
): Promise<T> {
  await alDia(deps)
  const ahora = deps.reloj()
  return f(await cargarEstado(deps.conexion.db), ahora)
}
