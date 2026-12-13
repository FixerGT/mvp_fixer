import { bc } from '@fixer/data/pasos'
import { hoyEnGuatemala, type Actor, type Derivados, type EventoNuevo, type Solicitud } from '@fixer/domain'
import { eq, inArray } from 'drizzle-orm'
import type { Ejecutor } from '../db/conexion'
import {
  ajustes,
  clientes,
  creditos,
  datosFacturaClientes,
  facturas,
  listaEspera,
  liquidaciones,
  quejas,
  solicitudes,
  tarifarios,
} from '../db/esquema'
import { falla, ok, registrarEvento, type Dependencias, type Resultado } from './base'

/**
 * Módulos de la BC (tarifario, lista de espera, créditos, quejas, facturas, pago al personal y
 * liquidaciones). Las reglas y los permisos son los de `@fixer/data/pasos` (`bc`): aquí solo se
 * leen las filas, se llama al paso y se guardan los cambios con su evento de bitácora, en una
 * sola transacción. Lo que mueve dinero o cambia un precio deja huella en la bitácora.
 */

const CLAVE_PAGO_PERSONAL = 'pago_personal'
type Partes = ReadonlyArray<keyof bc.ColeccionesBc>

/** Lee solo las colecciones que el paso necesita (las demás quedan vacías). */
export async function cargarBc(db: Ejecutor, partes: Partes, opciones: { clienteId?: string; solicitudId?: string; bloquear?: boolean } = {}): Promise<bc.ColeccionesBc> {
  const col = bc.COLECCIONES_VACIAS()
  const quiere = (p: keyof bc.ColeccionesBc) => partes.includes(p)
  if (quiere('tarifarios')) col.tarifarios = (await db.select({ d: tarifarios.datos }).from(tarifarios)).map((f) => f.d)
  if (quiere('listaEspera')) col.listaEspera = (await db.select({ d: listaEspera.datos }).from(listaEspera)).map((f) => f.d)
  if (quiere('creditos')) {
    const base = db.select({ d: creditos.datos }).from(creditos)
    const filas = opciones.clienteId
      ? opciones.bloquear
        ? await base.where(eq(creditos.clienteId, opciones.clienteId)).for('update')
        : await base.where(eq(creditos.clienteId, opciones.clienteId))
      : await base
    col.creditos = filas.map((f) => f.d)
  }
  if (quiere('quejas')) col.quejas = (await db.select({ d: quejas.datos }).from(quejas)).map((f) => f.d)
  if (quiere('facturas')) {
    const base = db.select({ d: facturas.datos }).from(facturas)
    col.facturas = (opciones.solicitudId ? await base.where(eq(facturas.solicitudId, opciones.solicitudId)) : await base).map((f) => f.d)
  }
  if (quiere('liquidaciones')) col.liquidaciones = (await db.select({ d: liquidaciones.datos }).from(liquidaciones)).map((f) => f.d)
  if (quiere('datosFactura')) {
    const base = db.select().from(datosFacturaClientes)
    const filas = opciones.clienteId ? await base.where(eq(datosFacturaClientes.clienteId, opciones.clienteId)) : await base
    col.datosFactura = Object.fromEntries(filas.map((f) => [f.clienteId, f.datos]))
  }
  if (quiere('pagoPersonal')) {
    const [f] = await db.select({ d: ajustes.datos }).from(ajustes).where(eq(ajustes.clave, CLAVE_PAGO_PERSONAL))
    if (f) col.pagoPersonal = f.d
  }
  return col
}

/** Guarda lo que cambió un paso (filas nuevas o editadas, por id). */
export async function guardarCambios(db: Ejecutor, c: bc.Cambios, ahora: string): Promise<void> {
  for (const t of c.tarifarios ?? [])
    await db.insert(tarifarios).values({ id: t.id, vigenteDesde: t.vigenteDesde, datos: t, creadoEn: ahora }).onConflictDoNothing()
  for (const e of c.listaEspera ?? [])
    await db
      .insert(listaEspera)
      .values({ id: e.id, telefono: e.telefono, municipioId: e.municipioId, zona: e.zona, avisadaEn: e.avisadaEn, datos: e })
      .onConflictDoUpdate({ target: listaEspera.id, set: { avisadaEn: e.avisadaEn, datos: e } })
  for (const k of c.creditos ?? [])
    await db.insert(creditos).values({ id: k.id, clienteId: k.clienteId, datos: k }).onConflictDoUpdate({ target: creditos.id, set: { datos: k } })
  for (const f of c.facturas ?? [])
    await db.insert(facturas).values({ id: f.id, solicitudId: f.solicitudId, estado: f.estado, datos: f }).onConflictDoUpdate({ target: facturas.id, set: { estado: f.estado, datos: f } })
  for (const q of c.quejas ?? [])
    await db
      .insert(quejas)
      .values({ id: q.id, clienteId: q.clienteId, venceResolucion: q.venceResolucion, resuelta: q.resueltaEn != null, datos: q })
      .onConflictDoUpdate({ target: quejas.id, set: { resuelta: q.resueltaEn != null, datos: q } })
  for (const l of c.liquidaciones ?? [])
    await db
      .insert(liquidaciones)
      .values({ id: l.id, personaId: l.personaId, semanaInicio: l.semanaInicio, estado: l.estado, datos: l })
      .onConflictDoUpdate({ target: liquidaciones.id, set: { estado: l.estado, datos: l } })
  if (c.datosFactura)
    await db
      .insert(datosFacturaClientes)
      .values({ clienteId: c.datosFactura.clienteId, datos: c.datosFactura.datos, actualizadoEn: ahora })
      .onConflictDoUpdate({ target: datosFacturaClientes.clienteId, set: { datos: c.datosFactura.datos, actualizadoEn: ahora } })
  if (c.pagoPersonal)
    await db
      .insert(ajustes)
      .values({ clave: CLAVE_PAGO_PERSONAL, datos: c.pagoPersonal, actualizadoEn: ahora })
      .onConflictDoUpdate({ target: ajustes.clave, set: { datos: c.pagoPersonal, actualizadoEn: ahora } })
}

/** Lo que crea o cambia una transición fuera de la solicitud: créditos nuevos o gastados y factura pendiente. */
export async function guardarDerivados(db: Ejecutor, clienteId: string, der: Derivados, ahora: string): Promise<void> {
  if (der.usosCredito.length) {
    const filas = await db.select({ d: creditos.datos }).from(creditos).where(inArray(creditos.id, der.usosCredito.map((u) => u.creditoId))).for('update')
    const gastados = bc.mezclar(
      [],
      filas.map((f) => {
        const u = der.usosCredito.filter((x) => x.creditoId === f.d.id).reduce((a, x) => a + x.centavos, 0)
        return { ...f.d, saldoCentavos: Math.max(0, f.d.saldoCentavos - u) }
      }),
    )
    await guardarCambios(db, { creditos: gastados }, ahora)
  }
  void clienteId
  await guardarCambios(db, { creditos: der.creditosNuevos, facturas: der.factura ? [der.factura] : undefined }, ahora)
}

function ctx(deps: Dependencias, actor: Actor): bc.Ctx {
  return { ahora: deps.reloj(), generarId: deps.generarId, actor, config: deps.fixo }
}

async function huella(db: Ejecutor, deps: Dependencias, actor: Actor, entidad: EventoNuevo['entidad'], id: string, accion: string, despues: Record<string, unknown>) {
  await registrarEvento(db, deps.generarId(), { en: deps.reloj(), actor, accion, entidad, entidadId: id, antes: null, despues })
}

/** Corre un paso dentro de una transacción: guarda los cambios y, si pide huella, la bitácora. */
async function correr<T>(
  deps: Dependencias,
  partes: Partes,
  paso: (col: bc.ColeccionesBc, tx: Ejecutor) => bc.Salida<T> | Promise<bc.Salida<T>>,
  auditar?: (valor: T) => { entidad: EventoNuevo['entidad']; id: string; accion: string; despues: Record<string, unknown> },
  actor?: Actor,
): Promise<Resultado<T>> {
  return deps.conexion.db.transaction(async (tx) => {
    const col = await cargarBc(tx, partes)
    const r = await paso(col, tx)
    if (!r.ok) return r
    await guardarCambios(tx, r.cambios, deps.reloj())
    if (auditar && actor) {
      const h = auditar(r.valor)
      await huella(tx, deps, actor, h.entidad, h.id, h.accion, h.despues)
    }
    return ok(r.valor)
  })
}


// ───────────── Tarifarios ─────────────

export async function tarifarioVigente(deps: Dependencias) {
  const col = await cargarBc(deps.conexion.db, ['tarifarios'])
  return bc.tarifarioVigenteEn(col, hoyEnGuatemala(new Date(deps.reloj())))
}
export async function listarTarifarios(deps: Dependencias, actor: Actor) {
  if (actor.tipo !== 'agente' && actor.tipo !== 'admin') return falla('SIN_PERMISO', 'Solo nuestro equipo puede hacer esto.')
  return ok(bc.listaDeTarifarios(await cargarBc(deps.conexion.db, ['tarifarios'])))
}
export const crearTarifario = (deps: Dependencias, actor: Actor, input: unknown) =>
  correr(
    deps,
    ['tarifarios'],
    (col) => bc.crearTarifario(col, input, hoyEnGuatemala(new Date(deps.reloj())), ctx(deps, actor)),
    (t) => ({ entidad: 'tarifario', id: t.id, accion: 'crear_tarifario', despues: { vigenteDesde: t.vigenteDesde } }),
    actor,
  )

// ───────────── Lista de espera ─────────────

export async function anotarListaEspera(deps: Dependencias, actor: Actor | null, input: unknown) {
  const quien = actor ?? { tipo: 'sistema' as const, id: 'sistema', nombre: 'Fixer' }
  const t = await tarifarioVigente(deps)
  return correr(deps, ['listaEspera'], (col) => bc.anotarListaEspera(col, input, ctx(deps, quien), t))
}
export async function listarListaEspera(deps: Dependencias, actor: Actor) {
  return bc.listarListaEspera(await cargarBc(deps.conexion.db, ['listaEspera']), actor)
}
export const marcarListaEsperaAvisada = (deps: Dependencias, actor: Actor, ids: string[]) =>
  correr(deps, ['listaEspera'], (col) => bc.marcarAvisadas(col, ids, ctx(deps, actor)))

// ───────────── Créditos ─────────────

export async function listarCreditos(deps: Dependencias, actor: Actor, clienteId: string) {
  const col = await cargarBc(deps.conexion.db, ['creditos'], { clienteId })
  return bc.listarCreditos(col, clienteId, actor, deps.reloj())
}
export async function otorgarCredito(deps: Dependencias, actor: Actor, input: unknown) {
  const id = (input as { clienteId?: unknown } | null)?.clienteId
  const existe = typeof id === 'string' ? (await deps.conexion.db.select({ id: clientes.id }).from(clientes).where(eq(clientes.id, id))).length > 0 : false
  return correr(
    deps,
    ['creditos'],
    () => bc.otorgarCredito(input, ctx(deps, actor), existe),
    (c) => ({ entidad: 'credito', id: c.id, accion: 'otorgar_credito', despues: { clienteId: c.clienteId, montoCentavos: c.montoCentavos, venceEn: c.venceEn } }),
    actor,
  )
}

// ───────────── Quejas ─────────────

export async function registrarQueja(deps: Dependencias, actor: Actor, input: unknown, canal: 'web' | 'whatsapp' = 'web') {
  const solicitudId = (input as { solicitudId?: unknown } | null)?.solicitudId
  const propias =
    typeof solicitudId === 'string'
      ? await deps.conexion.db.select({ id: solicitudes.id, clienteId: solicitudes.clienteId }).from(solicitudes).where(eq(solicitudes.id, solicitudId))
      : []
  return correr(deps, ['quejas'], (col) => bc.registrarQueja(col, input, canal, ctx(deps, actor), propias))
}
export async function listarQuejas(deps: Dependencias, actor: Actor) {
  return bc.listarQuejas(await cargarBc(deps.conexion.db, ['quejas']), actor)
}
export const acusarQueja = (deps: Dependencias, actor: Actor, id: string) =>
  correr(deps, ['quejas'], (col) => bc.acusarQuejaEn(col, id, ctx(deps, actor)))
export const resolverQueja = (deps: Dependencias, actor: Actor, id: string, resolucion: string) =>
  correr(
    deps,
    ['quejas'],
    (col) => bc.resolverQuejaEn(col, id, resolucion, ctx(deps, actor)),
    (q) => ({ entidad: 'queja', id: q.id, accion: 'resolver_queja', despues: { resueltaEn: q.resueltaEn } }),
    actor,
  )

// ───────────── Facturas ─────────────

export async function obtenerDatosFactura(deps: Dependencias, actor: Actor, clienteId: string) {
  const [f] = await deps.conexion.db.select({ d: datosFacturaClientes.datos }).from(datosFacturaClientes).where(eq(datosFacturaClientes.clienteId, clienteId))
  return bc.leerDatosFactura({ ...bc.COLECCIONES_VACIAS(), datosFactura: f ? { [clienteId]: f.d } : {} }, clienteId, actor)
}
export const guardarDatosFactura = (deps: Dependencias, actor: Actor, clienteId: string, input: unknown) =>
  correr(deps, [], () => bc.guardarDatosFacturaEn(clienteId, input, actor))
export async function listarFacturas(deps: Dependencias, actor: Actor) {
  return bc.listarFacturasEn(await cargarBc(deps.conexion.db, ['facturas']), actor)
}
export async function facturaDeSolicitud(deps: Dependencias, actor: Actor, solicitudId: string) {
  const [s] = await deps.conexion.db.select({ id: solicitudes.id, clienteId: solicitudes.clienteId }).from(solicitudes).where(eq(solicitudes.id, solicitudId))
  return bc.facturaDe(await cargarBc(deps.conexion.db, ['facturas']), s, actor)
}
export const emitirFactura = (deps: Dependencias, actor: Actor, id: string, input: unknown) =>
  correr(
    deps,
    ['facturas'],
    (col) => bc.emitirFactura(col, id, input, ctx(deps, actor)),
    (f) => ({ entidad: 'factura', id: f.id, accion: 'emitir_factura', despues: { serie: f.serie, numero: f.numero, montoCentavos: f.montoCentavos } }),
    actor,
  )
export const anularFactura = (deps: Dependencias, actor: Actor, id: string) =>
  correr(
    deps,
    ['facturas'],
    (col) => bc.anularFacturaEn(col, id, ctx(deps, actor)),
    (f) => ({ entidad: 'factura', id: f.id, accion: 'anular_factura', despues: { serie: f.serie, numero: f.numero } }),
    actor,
  )

// ───────────── Pago al personal y liquidaciones ─────────────

export async function obtenerPagoPersonal(deps: Dependencias, actor: Actor) {
  if (actor.tipo !== 'agente' && actor.tipo !== 'admin') return falla('SIN_PERMISO', 'Solo nuestro equipo puede hacer esto.')
  return ok((await cargarBc(deps.conexion.db, ['pagoPersonal'])).pagoPersonal)
}
export const guardarPagoPersonal = (deps: Dependencias, actor: Actor, input: unknown) =>
  correr(
    deps,
    [],
    () => bc.guardarPagoPersonal(input, ctx(deps, actor)),
    () => ({ entidad: 'ajuste', id: 'pago_personal', accion: 'cambiar_pago_personal', despues: {} }),
    actor,
  )

/** Borradores de la semana anterior. El trabajador los genera los lunes; el equipo puede pedirlos antes. */
export async function generarLiquidaciones(deps: Dependencias, actor: Actor) {
  const cerradas = (await deps.conexion.db.select({ d: solicitudes.datos }).from(solicitudes).where(eq(solicitudes.estado, 'cerrada'))).map((f) => f.d as Solicitud)
  return correr(deps, ['liquidaciones', 'pagoPersonal'], (col) => bc.generarLiquidaciones(col, cerradas, hoyEnGuatemala(new Date(deps.reloj())), ctx(deps, actor)))
}
export async function listarLiquidaciones(deps: Dependencias, actor: Actor) {
  return bc.listarLiquidaciones(await cargarBc(deps.conexion.db, ['liquidaciones']), actor)
}
export async function misLiquidaciones(deps: Dependencias, actor: Actor, personaId: string) {
  return bc.misLiquidaciones(await cargarBc(deps.conexion.db, ['liquidaciones']), personaId, actor)
}
export const aprobarLiquidacion = (deps: Dependencias, actor: Actor, id: string) =>
  correr(
    deps,
    ['liquidaciones'],
    (col) => bc.aprobarLiquidacionEn(col, id, ctx(deps, actor)),
    (l) => ({ entidad: 'liquidacion', id: l.id, accion: 'aprobar_liquidacion', despues: { totalCentavos: l.totalCentavos, personaId: l.personaId } }),
    actor,
  )
export const pagarLiquidacion = (deps: Dependencias, actor: Actor, id: string, referencia: string) =>
  correr(
    deps,
    ['liquidaciones'],
    (col) => bc.pagarLiquidacionEn(col, id, referencia, ctx(deps, actor)),
    (l) => ({ entidad: 'liquidacion', id: l.id, accion: 'pagar_liquidacion', despues: { totalCentavos: l.totalCentavos, referencia: l.referencia } }),
    actor,
  )

