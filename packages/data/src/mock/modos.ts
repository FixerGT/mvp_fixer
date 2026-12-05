import {
  accionSchema,
  aplicar,
  candidatasRapido,
  elegidaPorAsignar,
  hogarVerificado,
  modoDe,
  ofertasVisibles,
  ofrecimientosPara,
  ofrecimientosPorVencer,
  perfilPublico,
  publicacionesPorCerrar,
  puede,
  situacionRapido,
  trabajosCercaPara,
  vistaTrabajo,
  type AccionInput,
  type Actor,
  type Contexto,
  type EventoNuevo,
  type FixoConfig,
  type OfertaVisible,
  type PerfilPersonal,
  type ReputacionBase,
  type Solicitud,
  type TrabajoVisible,
} from '@fixer/domain'
import type { CandidataVisible, NuevaOfertaInput, ResultadoRepo, RespuestaOfrecimientoInput } from '../repositorio'
import type { EstadoDemo } from './mock-repository'
import { disponibilidadesEn, disponibleEn } from './personal'
import { REPUTACION_SEMILLA } from './semilla'

/**
 * Piezas del mock para «Fixer elige» y «Con ofertas». Funciones puras sobre el estado: las
 * reglas vienen de `@fixer/domain`; la clase solo las conecta y guarda.
 */

const SISTEMA: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Fixer' }

export interface PasoModo<T> {
  /** Estado nuevo sin eventos nuevos en la bitácora (la clase les pone id). null: sin cambios. */
  estado: EstadoDemo | null
  eventos: EventoNuevo[]
  resultado: ResultadoRepo<T>
}

const sinCambios = <T>(resultado: ResultadoRepo<T>): PasoModo<T> => ({ estado: null, eventos: [], resultado })

export function reputacionesDe(e: EstadoDemo): Record<string, ReputacionBase> {
  return e.reputaciones ?? REPUTACION_SEMILLA
}

/** Contexto del dominio para una acción sobre `s`, con lo que el mock sabe del resto. */
export function contextoDe(
  e: EstadoDemo,
  s: Solicitud,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): Contexto {
  const hogar = (e.hogares ?? []).find((h) => h.id === s.hogarId)
  return {
    actor,
    ahora,
    config,
    solicitudes: e.solicitudes,
    proveedores: e.proveedores,
    servicios: e.servicios,
    hogarCoordenadas: hogar?.privado.coordenadas ?? null,
    hogarVerificado: hogarVerificado(hogar),
    reputaciones: reputacionesDe(e),
    // «Fixer elige» no ofrece a quien está en pausa o no trabaja ese día, turno o municipio.
    disponibilidades: disponibilidadesEn(e, ahora),
  }
}

/** Aplica una acción y devuelve el estado nuevo con su evento (o el error). */
function aplicarEn(
  e: EstadoDemo,
  solicitudId: string,
  accionInput: AccionInput,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): PasoModo<Solicitud> {
  const p = accionSchema.safeParse(accionInput)
  if (!p.success) {
    return sinCambios({ ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos', campos: {} } })
  }
  const s = e.solicitudes.find((x) => x.id === solicitudId)
  if (!s) return sinCambios({ ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos el trabajo.' } })
  const r = aplicar(s, p.data, contextoDe(e, s, actor, ahora, config))
  if (!r.ok) {
    const { persistir: _p, ...error } = r.error
    return sinCambios({ ok: false, error })
  }
  return {
    estado: { ...e, solicitudes: e.solicitudes.map((x) => (x.id === s.id ? r.valor.solicitud : x)) },
    eventos: [r.valor.evento],
    resultado: { ok: true, valor: r.valor.solicitud },
  }
}

/**
 * Lo que vence o avanza solo, al leer (como la ventana de 24 h):
 *  - ofrecimientos sin respuesta: pasan a la siguiente persona;
 *  - publicaciones sin ofertas: se cierran (avisan al equipo o pasan a «Fixer elige»);
 *  - la persona elegida entre las ofertas se asigna en cuanto el pago y la casa lo permiten;
 *  - si Edgar lo decide (`ofrecerAutomatico`), se ofrece sola a la mejor persona.
 */
export function modosAlDia(e: EstadoDemo, ahora: string, config: FixoConfig): PasoModo<null> | null {
  let estado = e
  const eventos: EventoNuevo[] = []
  const correr = (id: string, accion: AccionInput) => {
    const r = aplicarEn(estado, id, accion, SISTEMA, ahora, config)
    if (r.estado) {
      estado = r.estado
      eventos.push(...r.eventos)
    }
  }

  for (const s of ofrecimientosPorVencer(estado.solicitudes, ahora)) correr(s.id, { tipo: 'vencer_ofrecimiento' })
  for (const s of publicacionesPorCerrar(estado.solicitudes, ahora)) correr(s.id, { tipo: 'cerrar_publicacion' })
  for (const s of estado.solicitudes) {
    const elegida = elegidaPorAsignar(s)
    if (!elegida) continue
    const ctx = contextoDe(estado, s, SISTEMA, ahora, config)
    if (puede(s, 'asignar', 'sistema', config, { hogarVerificado: ctx.hogarVerificado === true }).ok) {
      correr(s.id, { tipo: 'asignar', proveedorId: elegida })
    }
  }
  if (config.modos.rapido.ofrecerAutomatico) {
    for (const s of estado.solicitudes) {
      if (modoDe(s) !== 'rapido' || s.estado !== 'confirmada' || situacionRapido(s) !== 'por_ofrecer') continue
      const ctx = contextoDe(estado, s, SISTEMA, ahora, config)
      if (puede(s, 'ofrecer_servicio', 'sistema', config, { hogarVerificado: ctx.hogarVerificado === true }).ok) {
        correr(s.id, { tipo: 'ofrecer_servicio' })
      }
    }
  }
  if (!eventos.length) return null
  return { estado, eventos, resultado: { ok: true, valor: null } }
}

// ---------- personal ----------

function proveedorDe(e: EstadoDemo, actor: Actor) {
  if (actor.tipo !== 'proveedor') return null
  return e.proveedores.find((p) => p.id === actor.id && p.activo) ?? null
}

/**
 * «Trabajos cerca» según su disponibilidad: en pausa, en un día libre o fuera de sus días,
 * turnos o municipios no ve trabajos nuevos. Los que ya ofertó o en los que la eligieron los
 * sigue viendo, para saber cómo van.
 */
export function trabajosCercaEn(e: EstadoDemo, actor: Actor, ahora: string): TrabajoVisible[] {
  const p = proveedorDe(e, actor)
  if (!p) return []
  return trabajosCercaPara(p, e.solicitudes, ahora).filter((t) => {
    if (t.misOfertas.length > 0) return true
    const s = e.solicitudes.find((x) => x.id === t.solicitudId)
    return s != null && (elegidaPorAsignar(s) === p.id || disponibleEn(e, p, s, ahora))
  })
}

export function ofrecimientosEn(e: EstadoDemo, actor: Actor, ahora: string): TrabajoVisible[] {
  return proveedorDe(e, actor) ? ofrecimientosPara(actor.id, e.solicitudes, ahora) : []
}

const SOLO_PERSONAL = {
  ok: false as const,
  error: { codigo: 'SIN_PERMISO' as const, mensaje: 'Solo el personal puede hacer esto.' },
}

export function ofertarEn(
  e: EstadoDemo,
  solicitudId: string,
  input: NuevaOfertaInput,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): PasoModo<TrabajoVisible> {
  if (!proveedorDe(e, actor)) return sinCambios(SOLO_PERSONAL)
  const accion: AccionInput = { tipo: 'ofertar', montoCentavos: input.montoCentavos, comentario: input.comentario ?? '' }
  return comoTrabajo(aplicarEn(e, solicitudId, accion, actor, ahora, config), actor, ahora)
}

export function retirarOfertaEn(
  e: EstadoDemo,
  solicitudId: string,
  ofertaId: string,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): PasoModo<TrabajoVisible> {
  if (!proveedorDe(e, actor)) return sinCambios(SOLO_PERSONAL)
  return comoTrabajo(aplicarEn(e, solicitudId, { tipo: 'retirar_oferta', ofertaId }, actor, ahora, config), actor, ahora)
}

function comoTrabajo(r: PasoModo<Solicitud>, actor: Actor, ahora: string): PasoModo<TrabajoVisible> {
  if (!r.resultado.ok) return sinCambios(r.resultado)
  return { ...r, resultado: { ok: true, valor: vistaTrabajo(r.resultado.valor, actor.id, ahora) } }
}

export function responderOfrecimientoEn(
  e: EstadoDemo,
  solicitudId: string,
  input: RespuestaOfrecimientoInput,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): PasoModo<{ asignada: boolean }> {
  if (!proveedorDe(e, actor)) return sinCambios(SOLO_PERSONAL)
  const accion: AccionInput = input.acepta
    ? { tipo: 'aceptar_servicio' }
    : { tipo: 'rechazar_servicio', motivo: input.motivo ?? '' }
  const r = aplicarEn(e, solicitudId, accion, actor, ahora, config)
  if (!r.resultado.ok) return sinCambios(r.resultado)
  return { ...r, resultado: { ok: true, valor: { asignada: r.resultado.valor.proveedorId === actor.id } } }
}

// ---------- cliente y equipo ----------

const esEquipo = (a: Actor) => a.tipo === 'agente' || a.tipo === 'admin'

export function ofertasEn(
  e: EstadoDemo,
  solicitudId: string,
  actor: Actor,
  ahora: string,
): ResultadoRepo<OfertaVisible[]> {
  const s = e.solicitudes.find((x) => x.id === solicitudId)
  if (!s) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la solicitud.' } }
  if (!esEquipo(actor) && !(actor.tipo === 'cliente' && actor.id === s.clienteId)) {
    return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'No puedes ver estas ofertas.' } }
  }
  return { ok: true, valor: ofertasVisibles(s, e.proveedores, e.solicitudes, ahora, reputacionesDe(e)) }
}

export function candidatasEn(
  e: EstadoDemo,
  solicitudId: string,
  actor: Actor,
  ahora: string,
): ResultadoRepo<CandidataVisible[]> {
  if (!esEquipo(actor)) return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo.' } }
  const s = e.solicitudes.find((x) => x.id === solicitudId)
  if (!s) return { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la solicitud.' } }
  const reputaciones = reputacionesDe(e)
  const disponibilidades = disponibilidadesEn(e, ahora)
  return {
    ok: true,
    valor: candidatasRapido(s, { proveedores: e.proveedores, solicitudes: e.solicitudes, reputaciones, disponibilidades }).map((c) => ({
      perfil: perfilPublico(c.proveedor, e.solicitudes, reputaciones[c.proveedor.id]),
      favorita: c.favorita,
    })),
  }
}

export function perfilesEn(e: EstadoDemo, ids: readonly string[]): PerfilPersonal[] {
  const reputaciones = reputacionesDe(e)
  return e.proveedores
    .filter((p) => ids.includes(p.id))
    .map((p) => perfilPublico(p, e.solicitudes, reputaciones[p.id]))
}
