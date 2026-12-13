import type { Cargo } from '../config/politicas'
import type { FixoConfig } from '../config/fixo.config'
import { totalPagado } from '../pagos/pago'
import { diasHabilesTranscurridos } from '../util/dias-habiles'
import type { Centavos } from '../util/dinero'
import { fechaGt } from '../garantia/plazos'
import { inicioTurnoIso, sumarHoras } from '../util/tiempo'
import type { CargoCancelacion, Estado, ReglaCancelacion, DestinoDevolucion, Solicitud, TipoActor } from './tipos'

/**
 * Cancelar desde el servicio, según `FIXO_CONFIG.politicas` (la base de conocimiento de FIXER):
 *
 *  - Antes de aceptar el precio, cancelar nunca cuesta.
 *  - 24 horas o más de aviso: sin cargo; el cliente elige reembolso o crédito.
 *  - Menos de 24 horas: se puede reprogramar gratis una vez (dentro de 15 días); si cancela del
 *    todo se retiene el 25 % del precio.
 *  - Retracto: hasta 5 días hábiles después de contratar y antes del servicio, sin cargo aunque
 *    falten menos de 24 horas. PENDIENTE de abogado: por ahora el retracto manda sobre el 25 %.
 *  - Nadie da acceso tras 20 minutos y contacto: se retiene el 50 % y el otro 50 % queda como
 *    crédito por 30 días.
 *  - Si cancela Fixer, o la fuerza mayor lo impide: se devuelve todo.
 *
 * La pantalla muestra `vistaCancelacion` antes de confirmar; `aplicar('cancelar')` guarda lo mismo.
 */

/** Estados en los que el cliente ya aceptó un precio: aquí puede haber cargo. */
const CON_PRECIO_ACEPTADO: readonly Estado[] = ['confirmada', 'asignada']

export type MotivoCancelacion = 'cliente' | 'sin_acceso' | 'fuerza_mayor'

export interface VistaCancelacion {
  /** Hasta cuándo se cancela sin cargo. null si en este estado nunca hay cargo. */
  sinCargoHasta: string | null
  /** ¿Cancelar ahora tiene cargo? */
  conCargo: boolean
  /** Precio aceptado sobre el que se calcula el cargo (0 si aún no hay). */
  precioCentavos: Centavos
  cargoCentavos: Centavos
  paraPersonalCentavos: Centavos
  /** Lo que se devuelve si ya pagó: reembolso a la tarjeta más crédito. */
  devolucionCentavos: Centavos
  /** La parte de la devolución que vuelve a la tarjeta. */
  reembolsoCentavos: Centavos
  /** La parte de la devolución que queda como crédito. */
  creditoCentavos: Centavos
  /** Días de vigencia del crédito (null: no vence). */
  diasCredito: number | null
  /** Qué regla aplicó. */
  regla: ReglaCancelacion
  /** ¿El cliente puede elegir entre reembolso y crédito? */
  eligeDestino: boolean
  /** Con menos de 24 horas se ofrece primero reprogramar gratis, si todavía tiene esa opción. */
  reprogramarGratis: boolean
  /** Dentro del derecho de retracto. */
  enRetracto: boolean
}

/** Inicio del servicio (inicio del turno) en ISO UTC. */
export function inicioServicio(s: Pick<Solicitud, 'fecha' | 'turno'>): string {
  return inicioTurnoIso(s.fecha, s.turno)
}

/** Último momento para cancelar sin cargo. */
export function limiteSinCargo(s: Pick<Solicitud, 'fecha' | 'turno'>, config: FixoConfig): string {
  return sumarHoras(inicioServicio(s), -config.politicas.cancelacion.horasSinCargo)
}

/** Cargo sobre un precio: porcentaje redondeado al centavo o monto fijo, nunca más que el precio. */
export function calcularCargo(precioCentavos: Centavos, cargo: Cargo): Centavos {
  if (precioCentavos <= 0) return 0
  const monto =
    cargo.tipo === 'porcentaje'
      ? Math.round((precioCentavos * Math.max(0, cargo.valor)) / 100)
      : Math.max(0, Math.round(cargo.centavos))
  return Math.min(monto, precioCentavos)
}

function precioAceptado(s: Solicitud): Centavos {
  const vigente = s.cotizaciones.find((c) => c.vigente)
  return vigente?.aceptadaEn ? vigente.montoCentavos : 0
}

/** Cuándo se contrató: al pagar o, si no, al aceptar el precio. */
function contratadaEn(s: Solicitud): string | null {
  return s.pago?.pagadoEn ?? s.cotizaciones.find((c) => c.vigente)?.aceptadaEn ?? null
}

/** Lo que ya pagó el cliente (tarjeta más crédito). Con pagos de antes, el comprobante verificado. */
function valorPagado(s: Solicitud, precio: Centavos): Centavos {
  if (s.pago && s.pago.estado !== 'pendiente') return totalPagado(s.pago)
  return s.metodoPago !== 'efectivo' && s.comprobantes.at(-1)?.estado === 'verificado' ? precio : 0
}

/** ¿Sigue dentro del retracto? Hasta N días hábiles tras contratar y mientras el servicio no se preste. */
export function enRetracto(s: Solicitud, ahora: string, config: FixoConfig): boolean {
  if (!CON_PRECIO_ACEPTADO.includes(s.estado)) return false
  if (config.politicas.retracto.diasHabiles <= 0) return false
  const desde = contratadaEn(s)
  if (!desde) return false
  return diasHabilesTranscurridos(fechaGt(desde), fechaGt(ahora)) <= config.politicas.retracto.diasHabiles
}

/** Cambios de fecha que el cliente ya hizo con menos de 24 horas de aviso. */
function reprogramacionesTardias(s: Solicitud, config: FixoConfig): number {
  void config
  return (s.reprogramaciones ?? []).filter((r) => r.por.tipo === 'cliente' && r.sinAnticipacion === true).length
}

export interface OpcionesCancelacion {
  /** Quién cancela. Cancela el equipo = Fixer cancela: se devuelve todo. */
  actor: TipoActor
  ahora: string
  motivo?: MotivoCancelacion
  /** Adónde va la devolución. Por defecto, a la tarjeta. */
  destino?: DestinoDevolucion
}

/**
 * Lo que pasaría si se cancela ahora, con la regla que aplica y los montos exactos. Es lo que la
 * pantalla muestra antes de confirmar y lo que se guarda al cancelar.
 */
export function calcularCancelacion(s: Solicitud, o: OpcionesCancelacion, config: FixoConfig): VistaCancelacion {
  const p = config.politicas
  const precio = precioAceptado(s)
  const pagado = valorPagado(s, precio)
  const aplica = CON_PRECIO_ACEPTADO.includes(s.estado) && precio > 0
  const sinCargoHasta = aplica ? limiteSinCargo(s, config) : null
  const retracto = enRetracto(s, o.ahora, config)
  const motivo: MotivoCancelacion = o.motivo ?? 'cliente'

  let regla: ReglaCancelacion = 'sin_precio'
  let cargo = 0
  let eligeDestino = false
  let destino: DestinoDevolucion = o.destino ?? 'reembolso'
  let diasCredito: number | null = null
  let reprogramarGratis = false

  if (aplica) {
    if (o.actor === 'agente' || o.actor === 'admin' || o.actor === 'sistema') {
      // Cancela Fixer, o lo manda la fuerza mayor: se devuelve todo y el cliente no pierde nada.
      regla = motivo === 'sin_acceso' ? 'sin_acceso' : 'equipo'
      if (motivo === 'sin_acceso') {
        cargo = Math.round((precio * p.sinAcceso.retencionPorcentaje) / 100)
        destino = 'credito'
        diasCredito = p.sinAcceso.diasCredito
      }
    } else if (o.ahora <= (sinCargoHasta ?? '')) {
      regla = 'sin_cargo'
      eligeDestino = true
    } else if (retracto) {
      regla = 'retracto'
      eligeDestino = true
    } else {
      regla = 'tardia'
      cargo = calcularCargo(precio, p.cancelacion.cargoTardio)
      eligeDestino = true
      reprogramarGratis = reprogramacionesTardias(s, config) < p.reprogramacion.sinAnticipacion.maximas
    }
  }

  const devolucion = Math.max(0, pagado - cargo)
  const cargoPersonal = s.proveedorId
    ? Math.round((cargo * Math.min(100, Math.max(0, p.cancelacion.porcentajeParaPersonal))) / 100)
    : 0

  // A la tarjeta solo vuelve lo que se pagó con tarjeta; lo que se pagó con crédito vuelve como crédito.
  const tarjetaPagada = s.pago ? s.pago.montoCentavos : pagado
  const reembolso = destino === 'reembolso' ? Math.min(devolucion, tarjetaPagada) : 0
  const credito = devolucion - reembolso

  return {
    sinCargoHasta,
    conCargo: cargo > 0,
    precioCentavos: precio,
    cargoCentavos: cargo,
    paraPersonalCentavos: cargoPersonal,
    devolucionCentavos: devolucion,
    reembolsoCentavos: reembolso,
    creditoCentavos: credito,
    diasCredito: credito > 0 ? diasCredito : null,
    regla,
    eligeDestino: eligeDestino && devolucion > 0,
    reprogramarGratis,
    enRetracto: retracto && aplica,
  }
}

/** Lo que pasaría si `actor` cancela ahora (para las pantallas que solo muestran el aviso). */
export function vistaCancelacion(
  s: Solicitud,
  actor: TipoActor,
  ahora: string,
  config: FixoConfig,
  opciones: { motivo?: MotivoCancelacion; destino?: DestinoDevolucion } = {},
): VistaCancelacion {
  return calcularCancelacion(s, { actor, ahora, ...opciones }, config)
}

/** Lo que se guarda en la cancelación. `cargo` es null si no costó ni se devolvió nada. */
export function registroCancelacion(
  s: Solicitud,
  actor: TipoActor,
  ahora: string,
  config: FixoConfig,
  opciones: { motivo?: MotivoCancelacion; destino?: DestinoDevolucion } = {},
): {
  sinCargoHasta: string | null
  cargo: CargoCancelacion | null
  regla: ReglaCancelacion
  destino: DestinoDevolucion
  diasCredito: number | null
} {
  const v = vistaCancelacion(s, actor, ahora, config, opciones)
  const cargo =
    v.conCargo || v.devolucionCentavos > 0
      ? {
          cargoCentavos: v.cargoCentavos,
          paraPersonalCentavos: v.paraPersonalCentavos,
          devolucionCentavos: v.devolucionCentavos,
          reembolsoCentavos: v.reembolsoCentavos,
          creditoCentavos: v.creditoCentavos,
        }
      : null
  return {
    sinCargoHasta: v.sinCargoHasta,
    cargo,
    regla: v.regla,
    destino: v.creditoCentavos > 0 && v.reembolsoCentavos === 0 ? 'credito' : 'reembolso',
    diasCredito: v.diasCredito,
  }
}

/** El crédito que la repo debe crear al cancelar, o null si no hay. */
export function creditoDeCancelacion(s: Solicitud): { montoCentavos: Centavos; origen: 'cancelacion' | 'sin_acceso'; diasVigencia: number | null } | null {
  const c = s.cancelacion?.cargo
  if (!c || !c.creditoCentavos || c.creditoCentavos <= 0) return null
  return {
    montoCentavos: c.creditoCentavos,
    origen: s.cancelacion?.regla === 'sin_acceso' ? 'sin_acceso' : 'cancelacion',
    diasVigencia: s.cancelacion?.diasCredito ?? null,
  }
}
