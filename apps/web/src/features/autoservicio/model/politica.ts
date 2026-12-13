import {
  formatoMomento,
  formatoQ,
  type FixoConfig,
  type VistaCancelacion,
  type VistaReprogramacion,
} from '@fixer/domain'

/**
 * La política dicha antes de confirmar, para que el cliente sepa qué va a pasar:
 * «Sin cargo hasta mañana 8:00 a. m.», «Cancelar ahora tiene un cargo de Q 175.00».
 */

export interface TextoPolitica {
  /** La frase principal. */
  titulo: string
  /** Detalle: devolución, parte para el personal, etc. */
  detalle: string | null
  /** true si confirmar tiene un costo: la pantalla lo resalta. */
  conCargo: boolean
}

function cargoEnPalabras(config: FixoConfig): string {
  const c = config.politicas.cancelacion.cargoTardio
  return c.tipo === 'porcentaje' ? `el ${c.valor} %` : formatoQ(c.centavos)
}

const destino = (v: VistaCancelacion) =>
  v.eligeDestino
    ? `Te devolvemos ${formatoQ(v.devolucionCentavos)} a tu tarjeta, o los dejas como crédito para otra reserva.`
    : v.devolucionCentavos > 0
      ? `Te devolvemos ${formatoQ(v.devolucionCentavos)}.`
      : null

export function textoCancelacion(v: VistaCancelacion, ahora: string, config: FixoConfig): TextoPolitica {
  switch (v.regla) {
    case 'tardia': {
      const cambio = v.reprogramarGratis ? 'Antes de cancelar, puedes cambiar la fecha gratis una vez.' : null
      return {
        titulo: `Cancelar ahora tiene un cargo de ${formatoQ(v.cargoCentavos)}.`,
        detalle:
          [
            v.devolucionCentavos > 0 ? `Te devolvemos ${formatoQ(v.devolucionCentavos)} de lo que pagaste.` : null,
            v.paraPersonalCentavos > 0 ? 'Parte del cargo es para la persona que ya tenía tu servicio.' : null,
            cambio,
          ]
            .filter(Boolean)
            .join(' ') || null,
        conCargo: true,
      }
    }
    case 'retracto':
      return {
        titulo: `Cancelar no tiene cargo: estás dentro de tus ${config.politicas.retracto.diasHabiles} días hábiles para arrepentirte.`,
        detalle: destino(v),
        conCargo: false,
      }
    case 'sin_cargo':
      return {
        titulo: v.sinCargoHasta ? `Sin cargo hasta ${formatoMomento(v.sinCargoHasta, ahora)}.` : 'Cancelar no tiene cargo.',
        detalle: [destino(v), `Después, cancelar retiene ${cargoEnPalabras(config)} del precio.`].filter(Boolean).join(' '),
        conCargo: false,
      }
    case 'sin_acceso':
      return {
        titulo: `Se retiene ${formatoQ(v.cargoCentavos)} porque no hubo acceso.`,
        detalle: `Te quedan ${formatoQ(v.creditoCentavos)} como crédito por ${v.diasCredito ?? 30} días.`,
        conCargo: true,
      }
    case 'equipo':
      return { titulo: 'Cancelar no tiene cargo.', detalle: destino(v), conCargo: false }
    default:
      return { titulo: 'Cancelar no tiene cargo.', detalle: null, conCargo: false }
  }
}

export function textoReprogramacion(v: VistaReprogramacion, ahora: string): TextoPolitica {
  if (!v.puede) return { titulo: v.motivo ?? 'Ya no se puede cambiar la fecha.', detalle: null, conCargo: false }
  if (v.ultimaHora) {
    return {
      titulo: 'Cambiar la fecha ahora es gratis, pero solo esta vez.',
      detalle: 'Elige una nueva fecha dentro de los próximos 15 días.',
      conCargo: false,
    }
  }
  return {
    titulo: `Puedes cambiar la fecha sin cargo hasta ${formatoMomento(v.hasta, ahora)}.`,
    detalle: v.restantes === 1 ? 'Te queda 1 cambio.' : `Te quedan ${v.restantes} cambios.`,
    conCargo: false,
  }
}
