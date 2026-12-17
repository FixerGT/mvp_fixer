import type { TurnoId } from '../catalogo/turnos'
import type { FixoConfig } from '../config/fixo.config'
import { buscarChoque } from '../reglas/choques'
import { validarFechaServicio } from '../catalogo/tarifario'
import { hoyEnGuatemala, sumarDias, sumarHoras } from '../util/tiempo'
import { inicioServicio } from './cancelacion'
import type { CodigoError, Resultado } from './maquina'
import type { Actor, Estado, Proveedor, Solicitud, TipoActor } from './tipos'

/**
 * Cambiar la fecha desde el servicio, según `FIXO_CONFIG.politicas.reprogramacion`.
 *
 *  - Se puede antes de que la persona salga hacia la casa (no en camino, no en curso).
 *  - El cliente tiene `maximas` cambios y hasta `horasAntes` del turno; el equipo, sin límite.
 *  - La nueva fecha va de mañana a `diasMaximos` días.
 *  - Si había persona asignada, se revisa su disponibilidad en la nueva fecha: si está libre,
 *    sigue asignada; si no, se libera y la solicitud vuelve a «confirmada» para asignar otra.
 */

export type AsignacionTrasCambio = 'se_mantiene' | 'se_libera' | 'sin_asignar'

export interface Reprogramacion {
  de: { fecha: string; turno: TurnoId }
  a: { fecha: string; turno: TurnoId }
  por: Actor
  en: string
  motivo: string
  asignacion: AsignacionTrasCambio
  /** Quién estaba asignada antes del cambio (para avisarle). */
  proveedorAnteriorId: string | null
  /** El cambio se hizo con menos de 24 horas de aviso (el cliente tiene uno gratis). */
  sinAnticipacion?: boolean
  /** Por qué: el cliente, el equipo o fuerza mayor (lluvia fuerte, bloqueos, cortes de agua o luz). */
  motivoTipo?: MotivoReprogramacion
}

export type MotivoReprogramacion = 'cliente' | 'equipo' | 'fuerza_mayor'

export const ESTADOS_REPROGRAMABLES: readonly Estado[] = [
  'solicitada',
  'cotizada',
  'confirmada',
  'asignada',
]

const INTERNOS: readonly TipoActor[] = ['agente', 'admin']

const fallo = (codigo: CodigoError, mensaje: string): { ok: false; error: { codigo: CodigoError; mensaje: string } } => ({
  ok: false,
  error: { codigo, mensaje },
})
const OK = { ok: true as const, valor: true as const }

/** Cambios de fecha que hizo el cliente. Los del equipo no cuentan para el límite. */
export function reprogramacionesDelCliente(s: Solicitud): number {
  return (s.reprogramaciones ?? []).filter((r) => r.por.tipo === 'cliente').length
}

/** Cambios del cliente con 24 horas o más de aviso. */
export function reprogramacionesConAviso(s: Solicitud): number {
  return (s.reprogramaciones ?? []).filter((r) => r.por.tipo === 'cliente' && !r.sinAnticipacion).length
}

/** Cambios del cliente con menos de 24 horas de aviso (se permite uno gratis). */
export function reprogramacionesTardiasDelCliente(s: Solicitud): number {
  return (s.reprogramaciones ?? []).filter((r) => r.por.tipo === 'cliente' && r.sinAnticipacion === true).length
}

/** Último momento para que el cliente cambie la fecha. */
export function limiteReprogramacion(s: Pick<Solicitud, 'fecha' | 'turno'>, config: FixoConfig): string {
  return sumarHoras(inicioServicio(s), -config.politicas.reprogramacion.horasAntes)
}

/** Rango de fechas que se pueden elegir al cambiar. */
export function rangoNuevaFecha(ahora: string, config: FixoConfig): { desde: string; hasta: string } {
  const hoy = hoyEnGuatemala(new Date(ahora))
  return { desde: sumarDias(hoy, 1), hasta: sumarDias(hoy, config.politicas.reprogramacion.diasMaximos) }
}

/**
 * ¿Puede este actor cambiar la fecha? Sin `ahora` no se revisa el plazo (lo revisa siempre
 * `aplicar`); así `accionesDisponibles` muestra la opción y la pantalla explica el plazo.
 */
export function puedeReprogramar(
  s: Solicitud,
  actor: TipoActor,
  config: FixoConfig,
  ahora?: string,
): Resultado<true> {
  if (!ESTADOS_REPROGRAMABLES.includes(s.estado))
    return fallo('ESTADO_INVALIDO', 'Ya no se puede cambiar la fecha de este servicio.')
  if (s.enCamino) return fallo('ESTADO_INVALIDO', 'Tu personal ya va en camino: escríbenos para cambiar la fecha.')
  if (INTERNOS.includes(actor)) return OK
  const pol = config.politicas.reprogramacion
  // Con el turno ya empezado no se cambia por tu cuenta: la persona puede estar esperando en la puerta.
  if (ahora && ahora >= inicioServicio(s))
    return fallo('ESTADO_INVALIDO', 'El turno ya empezó. Escríbenos para coordinar.')
  if (ahora && ahora > limiteReprogramacion(s, config)) {
    // Menos de 24 horas: un solo cambio gratis y a una fecha cercana.
    if (reprogramacionesTardiasDelCliente(s) >= pol.sinAnticipacion.maximas)
      return fallo(
        'LIMITE_REPROGRAMACIONES',
        'Ya usaste el cambio gratis de última hora. Escríbenos o cancela.',
      )
    return OK
  }
  if (reprogramacionesConAviso(s) >= pol.maximas)
    return fallo(
      'LIMITE_REPROGRAMACIONES',
      pol.maximas === 1
        ? 'Ya cambiaste la fecha una vez. Para otro cambio, escríbenos.'
        : `Ya cambiaste la fecha ${pol.maximas} veces. Para otro cambio, escríbenos.`,
    )
  return OK
}

/** ¿Este cambio se hace con menos de 24 horas de aviso? */
export function esCambioTardio(s: Pick<Solicitud, 'fecha' | 'turno'>, ahora: string, config: FixoConfig): boolean {
  return ahora > limiteReprogramacion(s, config)
}

/**
 * La nueva fecha y turno: distinta de la actual, dentro del rango, de lunes a sábado (o domingo con
 * 48 horas de aviso) y, si el cambio es de última hora, dentro de 15 días de la fecha original.
 * La fuerza mayor y el equipo no tienen el tope de 15 días.
 */
export function revisarNuevaFecha(
  s: Solicitud,
  fecha: string,
  turno: TurnoId,
  ahora: string,
  config: FixoConfig,
  actor: TipoActor = 'cliente',
  motivoTipo: MotivoReprogramacion = 'cliente',
): Resultado<true> {
  if (fecha === s.fecha && turno === s.turno)
    return fallo('FECHA_INVALIDA', 'Elige un día o un turno distinto al que tienes.')
  const rango = rangoNuevaFecha(ahora, config)
  if (fecha < rango.desde) return fallo('FECHA_INVALIDA', 'Elige a partir de mañana.')
  if (fecha > rango.hasta)
    return fallo(
      'FECHA_INVALIDA',
      `Elige una fecha dentro de los próximos ${config.politicas.reprogramacion.diasMaximos} días.`,
    )
  const f = validarFechaServicio({ fecha, turno, ahora })
  if (!f.ok && f.motivo === 'domingo_sin_anticipacion')
    return fallo('FECHA_INVALIDA', 'El domingo se reserva con 48 horas de anticipación. Elige otro día.')
  const libre = INTERNOS.includes(actor) && motivoTipo !== 'cliente'
  if (!libre && esCambioTardio(s, ahora, config)) {
    const tope = sumarDias(s.fecha, config.politicas.reprogramacion.sinAnticipacion.diasMaximos)
    if (fecha > tope)
      return fallo(
        'FECHA_INVALIDA',
        `Con menos de ${config.politicas.reprogramacion.horasAntes} horas de aviso, el cambio es a una fecha dentro de ${config.politicas.reprogramacion.sinAnticipacion.diasMaximos} días del servicio.`,
      )
  }
  return OK
}

/** ¿Sigue la persona asignada con la nueva fecha? Libre y activa: sí. */
export function asignacionTrasCambio(
  s: Solicitud,
  fecha: string,
  turno: TurnoId,
  proveedores: readonly Proveedor[],
  solicitudes: readonly Solicitud[],
): AsignacionTrasCambio {
  if (!s.proveedorId) return 'sin_asignar'
  const p = proveedores.find((x) => x.id === s.proveedorId)
  if (!p || !p.activo) return 'se_libera'
  return buscarChoque(p.id, fecha, turno, solicitudes, s.id) ? 'se_libera' : 'se_mantiene'
}

/** Lo que la pantalla muestra antes de cambiar la fecha. */
export interface VistaReprogramacion {
  puede: boolean
  /** Por qué no, en palabras del cliente. */
  motivo: string | null
  /** Hasta cuándo se puede cambiar (cliente). */
  hasta: string
  /** Cambios que le quedan al cliente (con aviso de 24 horas o más). */
  restantes: number
  /** Hoy el cambio es de última hora: uno gratis y a una fecha cercana. */
  ultimaHora: boolean
  rango: { desde: string; hasta: string }
}

export function vistaReprogramacion(
  s: Solicitud,
  actor: TipoActor,
  ahora: string,
  config: FixoConfig,
): VistaReprogramacion {
  const r = puedeReprogramar(s, actor, config, ahora)
  return {
    puede: r.ok,
    motivo: r.ok ? null : r.error.mensaje,
    hasta: limiteReprogramacion(s, config),
    restantes: Math.max(0, config.politicas.reprogramacion.maximas - reprogramacionesConAviso(s)),
    ultimaHora: esCambioTardio(s, ahora, config),
    rango: rangoNuevaFecha(ahora, config),
  }
}
