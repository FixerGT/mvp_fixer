import {
  acusarQueja,
  anularFactura,
  aprobarLiquidacion,
  calcularLiquidacion,
  crearQueja,
  marcarLiquidacionPagada,
  nuevaEntradaListaEsperaSchema,
  nuevaQuejaSchema,
  nuevoCredito,
  registrarEmision,
  resolverQueja,
  saldoDisponible,
  semanaAnterior,
  validarDatosFactura,
  yaEstaEnLista,
  zonaCubierta,
  lunesDeLaSemana,
  PAGO_PERSONAL_POR_DEFECTO,
  TARIFARIO_VIGENTE,
  type Actor,
  type CanalQueja,
  type Credito,
  type DatosFactura,
  type EntradaListaEspera,
  type Factura,
  type FixoConfig,
  type Liquidacion,
  type PagoPersonal,
  type Queja,
  type Solicitud,
  type Tarifario,
} from '@fixer/domain'
import { z } from 'zod'
import type { ErrorRepo, ResultadoRepo } from '../repositorio'

/**
 * Reglas de los módulos de la BC que viven fuera de la solicitud: lista de espera, créditos, quejas,
 * facturas, liquidaciones, tarifarios y pago al personal. Son funciones puras sobre las colecciones:
 * el mock las guarda en su estado y la API en sus tablas, así los dos se comportan igual. Cada una
 * devuelve el valor y los `cambios` (filas nuevas o editadas, por id) que hay que guardar.
 */

export interface ColeccionesBc {
  creditos: Credito[]
  quejas: Queja[]
  listaEspera: EntradaListaEspera[]
  facturas: Factura[]
  liquidaciones: Liquidacion[]
  /** Versiones del tarifario, de la más vieja a la más nueva. Vacío = solo la de fábrica. */
  tarifarios: Tarifario[]
  /** Datos de factura por cliente. */
  datosFactura: Record<string, DatosFactura>
  pagoPersonal: PagoPersonal
}

export const COLECCIONES_VACIAS = (): ColeccionesBc => ({
  creditos: [],
  quejas: [],
  listaEspera: [],
  facturas: [],
  liquidaciones: [],
  tarifarios: [],
  datosFactura: {},
  pagoPersonal: structuredClone(PAGO_PERSONAL_POR_DEFECTO),
})

export type Cambios = {
  [K in 'creditos' | 'quejas' | 'listaEspera' | 'facturas' | 'liquidaciones' | 'tarifarios']?: ColeccionesBc[K]
} & { datosFactura?: { clienteId: string; datos: DatosFactura }; pagoPersonal?: PagoPersonal }

export type Salida<T> = { ok: true; valor: T; cambios: Cambios } | { ok: false; error: ErrorRepo }

export interface Ctx {
  ahora: string
  generarId: () => string
  actor: Actor
  config: FixoConfig
}

const fallo = (codigo: 'SIN_PERMISO' | 'NO_ENCONTRADA' | 'DATOS_INVALIDOS', mensaje: string, campos: Record<string, string> = {}): { ok: false; error: ErrorRepo } =>
  codigo === 'DATOS_INVALIDOS'
    ? { ok: false, error: { codigo, mensaje, campos } }
    : codigo === 'NO_ENCONTRADA'
      ? { ok: false, error: { codigo, mensaje } }
      : { ok: false, error: { codigo: 'SIN_PERMISO', mensaje } as ErrorRepo }

const esEquipo = (a: Actor) => a.tipo === 'agente' || a.tipo === 'admin'
const esAdmin = (a: Actor) => a.tipo === 'admin'
const SIN_PERMISO_EQUIPO = fallo('SIN_PERMISO', 'Solo nuestro equipo puede hacer esto.')
const SIN_PERMISO_ADMIN = fallo('SIN_PERMISO', 'Solo la administración puede hacer esto.')

function campos(e: z.ZodError): Record<string, string> {
  const c: Record<string, string> = {}
  for (const i of e.issues) c[i.path.join('.') || '_'] ??= i.message
  return c
}

// ───────────── Tarifarios ─────────────

/** La versión que rige en `fecha` (AAAA-MM-DD): la última cuyo inicio ya pasó. Sin versiones, la de fábrica. */
export function tarifarioVigenteEn(col: Pick<ColeccionesBc, 'tarifarios'>, fecha: string): Tarifario {
  const rigen = col.tarifarios.filter((t) => t.vigenteDesde <= fecha).sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde))
  return rigen.at(-1) ?? TARIFARIO_VIGENTE
}

export function listaDeTarifarios(col: Pick<ColeccionesBc, 'tarifarios'>): Tarifario[] {
  const todas = [...col.tarifarios]
  if (!todas.some((t) => t.id === TARIFARIO_VIGENTE.id)) todas.unshift(TARIFARIO_VIGENTE)
  return todas.sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde))
}

const centavos = z.number().int().min(1).max(100_000_00)
const tarifarioSchema = z.object({
  id: z.string().regex(/^\d{4}-\d{2}-\d{2}(-\d+)?$/),
  vigenteDesde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paquetes: z.array(z.object({ id: z.string(), precio: z.object({ semana: centavos, domingo: centavos }) }).passthrough()).min(1).max(10),
  adicionales: z.array(z.object({ id: z.string(), precio: z.object({ semana: centavos, domingo: centavos }) }).passthrough()).min(1).max(10),
  horaExtraCentavos: z.object({ semana: centavos, domingo: centavos }),
  zonas: z.object({ municipioId: z.string().min(1), zonas: z.array(z.number().int().min(1).max(25)).min(1).max(25) }),
  horasAnticipacionDomingo: z.number().int().min(0).max(240),
  diasMaximosAdelante: z.number().int().min(1).max(365),
  ivaPorcentaje: z.number().min(0).max(30),
  extrasSumanHoras: z.boolean(),
})

/** Crea una versión nueva: solo el admin, con inicio mañana o después y posterior a la última. Nunca edita una existente. */
export function crearTarifario(col: ColeccionesBc, input: unknown, hoy: string, ctx: Ctx): Salida<Tarifario> {
  if (!esAdmin(ctx.actor)) return SIN_PERMISO_ADMIN
  const p = tarifarioSchema.safeParse(input)
  if (!p.success) return fallo('DATOS_INVALIDOS', 'Revisa los datos del tarifario.', campos(p.error))
  const t = p.data as unknown as Tarifario
  const existentes = listaDeTarifarios(col)
  if (t.vigenteDesde <= hoy) return fallo('DATOS_INVALIDOS', 'La nueva versión debe empezar mañana o después.', { vigenteDesde: 'Elige una fecha futura.' })
  if (existentes.some((x) => x.id === t.id)) return fallo('DATOS_INVALIDOS', 'Ya existe una versión con ese identificador.', { id: 'Ya existe.' })
  if (t.vigenteDesde <= (existentes.at(-1)?.vigenteDesde ?? '')) return fallo('DATOS_INVALIDOS', 'Debe empezar después de la última versión.', { vigenteDesde: 'Debe ser posterior a la última versión.' })
  return { ok: true, valor: t, cambios: { tarifarios: [t] } }
}

// ───────────── Lista de espera ─────────────

export function anotarListaEspera(col: ColeccionesBc, input: unknown, ctx: Ctx, tarifario: Tarifario): Salida<EntradaListaEspera> {
  const p = nuevaEntradaListaEsperaSchema.safeParse(input)
  if (!p.success) return fallo('DATOS_INVALIDOS', 'Revisa los datos.', campos(p.error))
  const d = p.data
  const zona = d.zona ?? null
  if (zonaCubierta(d.municipioId, zona, tarifario))
    return fallo('DATOS_INVALIDOS', 'Esa zona ya está cubierta: puedes pedir tu servicio.', { zona: 'Ya llegamos a esta zona.' })
  const previa = col.listaEspera.find(
    (e) => e.telefono === d.telefono && e.municipioId === d.municipioId && e.zona === zona,
  )
  if (previa || yaEstaEnLista(col.listaEspera, { telefono: d.telefono, municipioId: d.municipioId, zona })) return { ok: true, valor: previa ?? col.listaEspera[0]!, cambios: {} }
  const e: EntradaListaEspera = {
    id: ctx.generarId(),
    nombre: d.nombre,
    telefono: d.telefono,
    municipioId: d.municipioId,
    zona,
    origen: d.origen === 'equipo' && !esEquipo(ctx.actor) ? 'web' : d.origen,
    creadaEn: ctx.ahora,
    avisadaEn: null,
  }
  return { ok: true, valor: e, cambios: { listaEspera: [e] } }
}

export function listarListaEspera(col: ColeccionesBc, actor: Actor): ResultadoRepo<EntradaListaEspera[]> {
  if (!esEquipo(actor)) return SIN_PERMISO_EQUIPO
  return { ok: true, valor: [...col.listaEspera].sort((a, b) => a.creadaEn.localeCompare(b.creadaEn)) }
}

export function marcarAvisadas(col: ColeccionesBc, ids: readonly string[], ctx: Ctx): Salida<EntradaListaEspera[]> {
  if (!esEquipo(ctx.actor)) return SIN_PERMISO_EQUIPO
  const cambiadas = col.listaEspera.filter((e) => ids.includes(e.id) && !e.avisadaEn).map((e) => ({ ...e, avisadaEn: ctx.ahora }))
  return { ok: true, valor: cambiadas, cambios: { listaEspera: cambiadas } }
}

// ───────────── Créditos ─────────────

const otorgarSchema = z.object({
  clienteId: z.string().min(1).max(64),
  montoCentavos: z.number().int().min(100).max(500_000),
  diasVigencia: z.number().int().min(1).max(365).nullish(),
})

export function listarCreditos(col: ColeccionesBc, clienteId: string, actor: Actor, ahora: string): ResultadoRepo<{ creditos: Credito[]; saldoCentavos: number }> {
  if (!esEquipo(actor) && !(actor.tipo === 'cliente' && actor.id === clienteId)) return fallo('SIN_PERMISO', 'No puedes ver estos créditos.')
  const propios = col.creditos.filter((c) => c.clienteId === clienteId).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
  return { ok: true, valor: { creditos: propios, saldoCentavos: saldoDisponible(propios, clienteId, ahora) } }
}

export function otorgarCredito(input: unknown, ctx: Ctx, clienteExiste: boolean): Salida<Credito> {
  if (!esEquipo(ctx.actor)) return SIN_PERMISO_EQUIPO
  const p = otorgarSchema.safeParse(input)
  if (!p.success) return fallo('DATOS_INVALIDOS', 'Revisa el monto (de Q1 a Q5,000).', campos(p.error))
  if (!clienteExiste) return fallo('NO_ENCONTRADA', 'No encontramos al cliente.')
  const c = nuevoCredito({ id: ctx.generarId(), clienteId: p.data.clienteId, montoCentavos: p.data.montoCentavos, origen: 'equipo', diasVigencia: p.data.diasVigencia ?? null }, ctx.ahora)
  return { ok: true, valor: c, cambios: { creditos: [c] } }
}

// ───────────── Quejas ─────────────

export function registrarQueja(
  col: ColeccionesBc,
  input: unknown,
  canal: CanalQueja,
  ctx: Ctx,
  solicitudesDelCliente: readonly Pick<Solicitud, 'id' | 'clienteId'>[],
): Salida<Queja> {
  const a = ctx.actor
  if (a.tipo !== 'cliente' && !esEquipo(a)) return fallo('SIN_PERMISO', 'Entra con tu teléfono para registrar tu queja.')
  const p = nuevaQuejaSchema.safeParse(input)
  if (!p.success) return fallo('DATOS_INVALIDOS', 'Revisa los datos.', campos(p.error))
  const clienteId = a.tipo === 'cliente' ? a.id : ((input as { clienteId?: string })?.clienteId ?? null)
  if (p.data.solicitudId) {
    const s = solicitudesDelCliente.find((x) => x.id === p.data.solicitudId)
    if (!s || (a.tipo === 'cliente' && s.clienteId !== a.id)) return fallo('NO_ENCONTRADA', 'No encontramos ese servicio.')
  }
  const q = crearQueja({ id: ctx.generarId(), clienteId, canal: esEquipo(a) ? 'equipo' : canal === 'equipo' ? 'web' : canal, ...p.data }, ctx.ahora, ctx.config.politicas.garantia)
  void col
  return { ok: true, valor: q, cambios: { quejas: [q] } }
}

export function listarQuejas(col: ColeccionesBc, actor: Actor): ResultadoRepo<Queja[]> {
  if (esEquipo(actor)) return { ok: true, valor: [...col.quejas].sort((a, b) => a.venceResolucion.localeCompare(b.venceResolucion)) }
  if (actor.tipo === 'cliente') return { ok: true, valor: col.quejas.filter((q) => q.clienteId === actor.id).sort((a, b) => b.creadaEn.localeCompare(a.creadaEn)) }
  return fallo('SIN_PERMISO', 'No puedes ver quejas.')
}

export function acusarQuejaEn(col: ColeccionesBc, id: string, ctx: Ctx): Salida<Queja> {
  if (!esEquipo(ctx.actor)) return SIN_PERMISO_EQUIPO
  const q = col.quejas.find((x) => x.id === id)
  if (!q) return fallo('NO_ENCONTRADA', 'No encontramos la queja.')
  const n = acusarQueja(q, ctx.ahora)
  return { ok: true, valor: n, cambios: n === q ? {} : { quejas: [n] } }
}

export function resolverQuejaEn(col: ColeccionesBc, id: string, resolucion: string, ctx: Ctx): Salida<Queja> {
  if (!esEquipo(ctx.actor)) return SIN_PERMISO_EQUIPO
  const q = col.quejas.find((x) => x.id === id)
  if (!q) return fallo('NO_ENCONTRADA', 'No encontramos la queja.')
  const r = resolverQueja(q, resolucion, ctx.ahora)
  if (!r.ok) return fallo('DATOS_INVALIDOS', r.mensaje, { resolucion: r.mensaje })
  return { ok: true, valor: r.queja, cambios: { quejas: [r.queja] } }
}

// ───────────── Facturas y datos de factura ─────────────

export function guardarDatosFacturaEn(clienteId: string, input: unknown, actor: Actor): Salida<DatosFactura> {
  if (!(actor.tipo === 'cliente' && actor.id === clienteId) && !esEquipo(actor)) return fallo('SIN_PERMISO', 'No puedes cambiar estos datos.')
  const i = z.object({ nit: z.string().max(20), nombre: z.string().max(120) }).safeParse(input)
  if (!i.success) return fallo('DATOS_INVALIDOS', 'Revisa los datos de factura.', campos(i.error))
  const v = validarDatosFactura(i.data)
  if (!v.ok) return fallo('DATOS_INVALIDOS', v.mensaje, { [v.campo]: v.mensaje })
  return { ok: true, valor: v.datos, cambios: { datosFactura: { clienteId, datos: v.datos } } }
}

export function leerDatosFactura(col: ColeccionesBc, clienteId: string, actor: Actor): ResultadoRepo<DatosFactura | null> {
  if (!(actor.tipo === 'cliente' && actor.id === clienteId) && !esEquipo(actor)) return fallo('SIN_PERMISO', 'No puedes ver estos datos.')
  return { ok: true, valor: col.datosFactura[clienteId] ?? null }
}

export function listarFacturasEn(col: ColeccionesBc, actor: Actor): ResultadoRepo<Factura[]> {
  if (!esEquipo(actor)) return SIN_PERMISO_EQUIPO
  return { ok: true, valor: [...col.facturas].sort((a, b) => a.creadaEn.localeCompare(b.creadaEn)) }
}

/** La factura de un servicio: el cliente dueño o el equipo. */
export function facturaDe(col: ColeccionesBc, solicitud: Pick<Solicitud, 'id' | 'clienteId'> | undefined, actor: Actor): ResultadoRepo<Factura | null> {
  if (!solicitud) return fallo('NO_ENCONTRADA', 'No encontramos el servicio.')
  if (!esEquipo(actor) && !(actor.tipo === 'cliente' && actor.id === solicitud.clienteId)) return fallo('NO_ENCONTRADA', 'No encontramos el servicio.')
  const f = col.facturas.filter((x) => x.solicitudId === solicitud.id && x.estado !== 'anulada').at(-1) ?? null
  return { ok: true, valor: f }
}

const emisionSchema = z.object({
  serie: z.string().max(20),
  numero: z.string().max(20),
  autorizacionUuid: z.string().max(40),
  pdfArchivoId: z.string().max(64).nullish(),
})

export function emitirFactura(col: ColeccionesBc, id: string, input: unknown, ctx: Ctx): Salida<Factura> {
  if (!esEquipo(ctx.actor)) return SIN_PERMISO_EQUIPO
  const f = col.facturas.find((x) => x.id === id)
  if (!f) return fallo('NO_ENCONTRADA', 'No encontramos la factura.')
  const p = emisionSchema.safeParse(input)
  if (!p.success) return fallo('DATOS_INVALIDOS', 'Revisa los datos de la factura.', campos(p.error))
  const r = registrarEmision(f, p.data, ctx.ahora)
  if (!r.ok) return fallo('DATOS_INVALIDOS', r.mensaje)
  return { ok: true, valor: r.factura, cambios: { facturas: [r.factura] } }
}

export function anularFacturaEn(col: ColeccionesBc, id: string, ctx: Ctx): Salida<Factura> {
  if (!esAdmin(ctx.actor)) return SIN_PERMISO_ADMIN
  const f = col.facturas.find((x) => x.id === id)
  if (!f) return fallo('NO_ENCONTRADA', 'No encontramos la factura.')
  const r = anularFactura(f)
  if (!r.ok) return fallo('DATOS_INVALIDOS', r.mensaje)
  return { ok: true, valor: r.factura, cambios: { facturas: [r.factura] } }
}

// ───────────── Pago al personal y liquidaciones ─────────────

const montoPago = z.number().int().min(0).max(100_000_00).nullable()
const pagoPersonalSchema = z.object({
  paquetes: z.object({ 'cocina-banos': montoPago, express: montoPago, esencial: montoPago }),
  adicionales: z.object({ cuarto: montoPago, bano: montoPago, patio: montoPago, mascotas: montoPago }),
  multiplicadorDomingo: z.number().min(1).max(3),
})

export function guardarPagoPersonal(input: unknown, ctx: Ctx): Salida<PagoPersonal> {
  if (!esAdmin(ctx.actor)) return SIN_PERMISO_ADMIN
  const p = pagoPersonalSchema.safeParse(input)
  if (!p.success) return fallo('DATOS_INVALIDOS', 'Revisa los montos.', campos(p.error))
  return { ok: true, valor: p.data, cambios: { pagoPersonal: p.data } }
}

/**
 * Genera el borrador de la semana anterior (lunes a domingo) para cada persona con servicios
 * cerrados. Si ya hay una liquidación de esa persona y semana, no la repite.
 */
export function generarLiquidaciones(
  col: ColeccionesBc,
  solicitudes: readonly Solicitud[],
  hoy: string,
  ctx: Ctx,
): Salida<Liquidacion[]> {
  if (!esEquipo(ctx.actor) && ctx.actor.tipo !== 'sistema') return SIN_PERMISO_EQUIPO
  const semana = semanaAnterior(hoy)
  const inicio = lunesDeLaSemana(semana.inicio)
  const yaLiquidadas = new Set(col.liquidaciones.flatMap((l) => l.lineas.map((x) => x.solicitudId)))
  const personas = [...new Set(solicitudes.filter((s) => s.estado === 'cerrada' && s.proveedorId).map((s) => s.proveedorId!))]
  const nuevas: Liquidacion[] = []
  for (const personaId of personas) {
    if (col.liquidaciones.some((l) => l.personaId === personaId && l.semanaInicio === inicio)) continue
    const l = calcularLiquidacion({ id: ctx.generarId(), personaId, semanaInicio: inicio, servicios: solicitudes, yaLiquidadas, pago: col.pagoPersonal, ahora: ctx.ahora })
    if (l.lineas.length || l.propinasCentavos || l.faltantes.length) nuevas.push(l)
  }
  return { ok: true, valor: nuevas, cambios: { liquidaciones: nuevas } }
}

export function listarLiquidaciones(col: ColeccionesBc, actor: Actor): ResultadoRepo<Liquidacion[]> {
  if (!esEquipo(actor)) return SIN_PERMISO_EQUIPO
  return { ok: true, valor: [...col.liquidaciones].sort((a, b) => b.semanaInicio.localeCompare(a.semanaInicio) || a.personaId.localeCompare(b.personaId)) }
}

/** Lo que la persona ve de sus pagos: solo las aprobadas o pagadas (el borrador es interno). */
export function misLiquidaciones(col: ColeccionesBc, personaId: string, actor: Actor): ResultadoRepo<Liquidacion[]> {
  if (!(actor.tipo === 'proveedor' && actor.id === personaId) && !esEquipo(actor)) return fallo('SIN_PERMISO', 'No puedes ver estos pagos.')
  const mias = col.liquidaciones.filter((l) => l.personaId === personaId)
  return { ok: true, valor: (esEquipo(actor) ? mias : mias.filter((l) => l.estado !== 'borrador')).sort((a, b) => b.semanaInicio.localeCompare(a.semanaInicio)) }
}

export function aprobarLiquidacionEn(col: ColeccionesBc, id: string, ctx: Ctx): Salida<Liquidacion> {
  if (!esAdmin(ctx.actor)) return SIN_PERMISO_ADMIN
  const l = col.liquidaciones.find((x) => x.id === id)
  if (!l) return fallo('NO_ENCONTRADA', 'No encontramos la liquidación.')
  // Si el equipo completó los montos después de generar el borrador, se vuelve a calcular con ellos.
  const r = aprobarLiquidacion(l, ctx.ahora)
  if (!r.ok) return fallo('DATOS_INVALIDOS', r.mensaje)
  return { ok: true, valor: r.liquidacion, cambios: { liquidaciones: [r.liquidacion] } }
}

export function pagarLiquidacionEn(col: ColeccionesBc, id: string, referencia: string, ctx: Ctx): Salida<Liquidacion> {
  if (!esAdmin(ctx.actor)) return SIN_PERMISO_ADMIN
  const l = col.liquidaciones.find((x) => x.id === id)
  if (!l) return fallo('NO_ENCONTRADA', 'No encontramos la liquidación.')
  const r = marcarLiquidacionPagada(l, referencia, ctx.ahora)
  if (!r.ok) return fallo('DATOS_INVALIDOS', r.mensaje, { referencia: r.mensaje })
  return { ok: true, valor: r.liquidacion, cambios: { liquidaciones: [r.liquidacion] } }
}

/** Mezcla filas nuevas o editadas, por id, en una colección. */
export function mezclar<T extends { id: string }>(actual: readonly T[], cambios: readonly T[] | undefined): T[] {
  if (!cambios?.length) return [...actual]
  const por = new Map(actual.map((x) => [x.id, x]))
  for (const c of cambios) por.set(c.id, c)
  return [...por.values()]
}

export function aplicarCambios(col: ColeccionesBc, c: Cambios): ColeccionesBc {
  return {
    creditos: mezclar(col.creditos, c.creditos),
    quejas: mezclar(col.quejas, c.quejas),
    listaEspera: mezclar(col.listaEspera, c.listaEspera),
    facturas: mezclar(col.facturas, c.facturas),
    liquidaciones: mezclar(col.liquidaciones, c.liquidaciones),
    tarifarios: mezclar(col.tarifarios, c.tarifarios),
    datosFactura: c.datosFactura ? { ...col.datosFactura, [c.datosFactura.clienteId]: c.datosFactura.datos } : col.datosFactura,
    pagoPersonal: c.pagoPersonal ?? col.pagoPersonal,
  }
}

