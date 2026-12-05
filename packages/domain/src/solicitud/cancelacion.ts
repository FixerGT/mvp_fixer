import type { Cargo } from '../config/politicas'
import type { FixoConfig } from '../config/fixo.config'
import type { Centavos } from '../util/dinero'
import { inicioTurnoIso, sumarHoras } from '../util/tiempo'
import type { CargoCancelacion, Estado, Solicitud, TipoActor } from './tipos'

/**
 * Cancelar desde el servicio, según `FIXO_CONFIG.politicas.cancelacion`.
 *
 *  - Antes de aceptar el precio, cancelar nunca cuesta.
 *  - Después de aceptarlo, no cuesta hasta `horasSinCargo` antes del inicio del turno. Más tarde,
 *    se cobra `cargoTardio` sobre el precio aceptado y la persona asignada recibe su parte.
 *  - Si cancela el equipo (p. ej. por una llamada), no hay cargo: lo decide el equipo aparte.
 *
 * La pantalla muestra `vistaCancelacion` antes de confirmar; `aplicar('cancelar')` guarda lo mismo.
 */

/** Estados en los que el cliente ya aceptó un precio: aquí puede haber cargo. */
const CON_PRECIO_ACEPTADO: readonly Estado[] = ['confirmada', 'asignada']

export interface VistaCancelacion {
  /** Hasta cuándo se cancela sin cargo. null si en este estado nunca hay cargo. */
  sinCargoHasta: string | null
  /** ¿Cancelar ahora tiene cargo? */
  conCargo: boolean
  /** Precio aceptado sobre el que se calcula el cargo (0 si aún no hay). */
  precioCentavos: Centavos
  cargoCentavos: Centavos
  paraPersonalCentavos: Centavos
  /** Lo que se devuelve si ya pagó y verificamos el pago. */
  devolucionCentavos: Centavos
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

function pagoVerificadoNoEfectivo(s: Solicitud): boolean {
  return s.metodoPago !== 'efectivo' && s.comprobantes.at(-1)?.estado === 'verificado'
}

/** Lo que pasaría si `actor` cancela ahora. */
export function vistaCancelacion(
  s: Solicitud,
  actor: TipoActor,
  ahora: string,
  config: FixoConfig,
): VistaCancelacion {
  const precio = precioAceptado(s)
  const pagado = pagoVerificadoNoEfectivo(s)
  const aplica = CON_PRECIO_ACEPTADO.includes(s.estado) && precio > 0
  const sinCargoHasta = aplica ? limiteSinCargo(s, config) : null
  const conCargo = aplica && actor === 'cliente' && sinCargoHasta != null && ahora > sinCargoHasta
  const politica = config.politicas.cancelacion
  const cargo = conCargo ? calcularCargo(precio, politica.cargoTardio) : 0
  const paraPersonal = s.proveedorId
    ? Math.round((cargo * Math.min(100, Math.max(0, politica.porcentajeParaPersonal))) / 100)
    : 0
  return {
    sinCargoHasta,
    conCargo: cargo > 0,
    precioCentavos: precio,
    cargoCentavos: cargo,
    paraPersonalCentavos: paraPersonal,
    devolucionCentavos: pagado ? precio - cargo : 0,
  }
}

/** Lo que se guarda en la cancelación. `cargo` es null si no costó nada. */
export function registroCancelacion(
  s: Solicitud,
  actor: TipoActor,
  ahora: string,
  config: FixoConfig,
): { sinCargoHasta: string | null; cargo: CargoCancelacion | null } {
  const v = vistaCancelacion(s, actor, ahora, config)
  const cargo =
    v.conCargo || v.devolucionCentavos > 0
      ? {
          cargoCentavos: v.cargoCentavos,
          paraPersonalCentavos: v.paraPersonalCentavos,
          devolucionCentavos: v.devolucionCentavos,
        }
      : null
  return { sinCargoHasta: v.sinCargoHasta, cargo }
}
