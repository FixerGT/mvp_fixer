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
  return c.tipo === 'porcentaje' ? `el ${c.valor} % del precio` : formatoQ(c.centavos)
}

export function textoCancelacion(v: VistaCancelacion, ahora: string, config: FixoConfig): TextoPolitica {
  if (v.conCargo) {
    const devolucion =
      v.devolucionCentavos > 0 ? `Te devolvemos ${formatoQ(v.devolucionCentavos)} de lo que pagaste.` : null
    const personal =
      v.paraPersonalCentavos > 0 ? `Parte del cargo es para la persona que ya tenía tu servicio.` : null
    return {
      titulo: `Cancelar ahora tiene un cargo de ${formatoQ(v.cargoCentavos)}.`,
      detalle: [devolucion, personal].filter(Boolean).join(' ') || null,
      conCargo: true,
    }
  }
  if (v.sinCargoHasta) {
    return {
      titulo: `Sin cargo hasta ${formatoMomento(v.sinCargoHasta, ahora)}.`,
      detalle:
        (v.devolucionCentavos > 0 ? `Te devolvemos ${formatoQ(v.devolucionCentavos)}. ` : '') +
        `Después, cancelar cuesta ${cargoEnPalabras(config)}.`,
      conCargo: false,
    }
  }
  return { titulo: 'Cancelar no tiene cargo.', detalle: null, conCargo: false }
}

export function textoReprogramacion(v: VistaReprogramacion, ahora: string): TextoPolitica {
  if (!v.puede) return { titulo: v.motivo ?? 'Ya no se puede cambiar la fecha.', detalle: null, conCargo: false }
  return {
    titulo: `Puedes cambiar la fecha sin cargo hasta ${formatoMomento(v.hasta, ahora)}.`,
    detalle: v.restantes === 1 ? 'Te queda 1 cambio.' : `Te quedan ${v.restantes} cambios.`,
    conCargo: false,
  }
}
