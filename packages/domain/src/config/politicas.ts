import type { Centavos } from '../util/dinero'

/** Un cargo: porcentaje del precio aceptado o un monto fijo (en centavos). */
export type Cargo = { tipo: 'porcentaje'; valor: number } | { tipo: 'monto'; centavos: Centavos }

/**
 * Lo que el cliente resuelve solo, sin llamar: cancelar, cambiar la fecha, calificar y dejar
 * propina. PENDIENTE de Edgar (preguntas §2, §3 y §8): todos los valores son propuesta y se
 * cambian aquí sin tocar reglas ni pantallas.
 */
export interface PoliticasCliente {
  cancelacion: {
    /** Sin cargo hasta estas horas antes de que empiece el turno del servicio. */
    horasSinCargo: number
    /**
     * Cargo si cancela después del límite. Solo aplica cuando el cliente ya aceptó el precio
     * (y sobre ese precio); antes de aceptar, cancelar nunca cuesta.
     */
    cargoTardio: Cargo
    /** Qué parte del cargo (%) recibe la persona asignada. Sin persona asignada no recibe nada. */
    porcentajeParaPersonal: number
  }
  reprogramacion: {
    /** Cuántas veces puede cambiar la fecha el cliente por su cuenta. El equipo no tiene límite. */
    maximas: number
    /** Hasta cuántas horas antes del turno se puede cambiar la fecha. Después, solo cancelar o escribirnos. */
    horasAntes: number
    /** Hasta cuántos días adelante se puede mover. */
    diasMaximos: number
  }
  propina: {
    /** Montos que se ofrecen con un toque. */
    sugeridasCentavos: Centavos[]
    minimoCentavos: Centavos
    maximoCentavos: Centavos
    /** Cómo puede pagar la propina el cliente. */
    metodos: Array<'transferencia' | 'tarjeta' | 'efectivo'>
    /** Qué parte (%) se le paga a la persona que hizo el servicio. */
    porcentajeParaPersonal: number
  }
  calificacion: {
    /** Etiquetas rápidas que el cliente puede marcar. */
    etiquetas: string[]
    /** Con estas estrellas o menos se avisa al equipo para la llamada de cierre. */
    umbralAviso: 1 | 2 | 3 | 4 | 5
  }
}

export const POLITICAS_CLIENTE: PoliticasCliente = {
  cancelacion: {
    horasSinCargo: 24,
    cargoTardio: { tipo: 'porcentaje', valor: 50 },
    porcentajeParaPersonal: 50,
  },
  reprogramacion: { maximas: 2, horasAntes: 24, diasMaximos: 60 },
  propina: {
    sugeridasCentavos: [2_000, 3_000, 5_000],
    minimoCentavos: 500,
    maximoCentavos: 50_000,
    metodos: ['transferencia', 'efectivo'],
    porcentajeParaPersonal: 100,
  },
  calificacion: {
    etiquetas: ['Puntual', 'Muy limpia', 'Amable', 'Cuidadosa', 'Ordenada'],
    umbralAviso: 3,
  },
}
