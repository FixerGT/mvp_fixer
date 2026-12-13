import type { Centavos } from '../util/dinero'

/** Un cargo: porcentaje del precio aceptado o un monto fijo (en centavos). */
export type Cargo = { tipo: 'porcentaje'; valor: number } | { tipo: 'monto'; centavos: Centavos }

/**
 * Lo que el cliente resuelve solo, sin llamar: cancelar, cambiar la fecha, calificar y dejar
 * propina, más la garantía. Salen de la base de conocimiento de FIXER (15 de diciembre de 2026).
 * Lo que la BC no dice queda marcado PENDIENTE de Edgar (docs/preguntas-para-edgar.md) y se cambia
 * aquí sin tocar reglas ni pantallas.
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
    /**
     * Qué parte del cargo (%) recibe la persona asignada. PENDIENTE de Edgar: la BC no lo dice,
     * así que por ahora no recibe nada.
     */
    porcentajeParaPersonal: number
  }
  reprogramacion: {
    /**
     * Cuántas veces puede cambiar la fecha el cliente por su cuenta con 24 horas o más de aviso.
     * PENDIENTE de Edgar. El equipo no tiene límite.
     */
    maximas: number
    /** Antes de estas horas del turno el cambio es libre; después rige `sinAnticipacion`. */
    horasAntes: number
    /** Hasta cuántos días adelante se puede mover. */
    diasMaximos: number
    /** Con menos de `horasAntes` de aviso: un solo cambio gratis y a una fecha cercana. */
    sinAnticipacion: {
      maximas: number
      /** La nueva fecha va hasta estos días después de la fecha original. */
      diasMaximos: number
    }
  }
  /** Nadie da acceso al llegar. */
  sinAcceso: {
    /** Minutos de espera desde el inicio del turno antes de poder reportarlo. */
    minutosEspera: number
    /** Intentos de contacto (llamada o chat) que deben quedar registrados. */
    intentosContacto: number
    /** Se retiene este % del precio. */
    retencionPorcentaje: number
    /** Se da este % como crédito. */
    creditoPorcentaje: number
    diasCredito: number
  }
  /** Si Fixer cancela o la persona llega tarde sin avisar. */
  compensacion: {
    minutosTardanza: number
    /** Descuento sobre ese servicio si el cliente no pide el reembolso total. */
    descuentoPorcentaje: number
  }
  /** Derecho de retracto tras contratar, si el servicio no se ha prestado. */
  retracto: { diasHabiles: number }
  /** Garantía de calidad, daños y quejas. */
  garantia: {
    /** Horas después de terminar el servicio para pedir un repaso o reportar un daño. */
    horasVentana: number
    /** Horas hábiles en que el equipo responde un repaso. */
    horasRespuestaRepaso: number
    /** El repaso se hace dentro de estas horas. */
    horasParaRepasar: number
    fotosRepaso: { minimo: number; maximo: number }
    /** Tope por servicio de lo que Fixer repara, repone o paga por daños. */
    topeDanosCentavos: Centavos
    /** Queja: se confirma recepción en estos días hábiles… */
    diasHabilesAcuse: number
    /** …y se resuelve en estos. */
    diasHabilesResolucion: number
  }
  propina: {
    /** Montos que se ofrecen con un toque. */
    sugeridasCentavos: Centavos[]
    minimoCentavos: Centavos
    maximoCentavos: Centavos
    /** Cómo puede pagar la propina el cliente: solo con tarjeta, por un enlace aparte. */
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

/** Versión de los términos y del aviso de privacidad vigentes. Se guarda al aceptarlos. */
export const VERSION_TERMINOS = '2026-12-15'

export const POLITICAS_CLIENTE: PoliticasCliente = {
  cancelacion: {
    horasSinCargo: 24,
    cargoTardio: { tipo: 'porcentaje', valor: 25 },
    porcentajeParaPersonal: 0,
  },
  reprogramacion: {
    maximas: 2,
    horasAntes: 24,
    diasMaximos: 60,
    sinAnticipacion: { maximas: 1, diasMaximos: 15 },
  },
  sinAcceso: {
    minutosEspera: 20,
    intentosContacto: 2,
    retencionPorcentaje: 50,
    creditoPorcentaje: 50,
    diasCredito: 30,
  },
  compensacion: { minutosTardanza: 30, descuentoPorcentaje: 10 },
  retracto: { diasHabiles: 5 },
  garantia: {
    horasVentana: 48,
    horasRespuestaRepaso: 4,
    horasParaRepasar: 72,
    fotosRepaso: { minimo: 1, maximo: 6 },
    topeDanosCentavos: 100_000,
    diasHabilesAcuse: 1,
    diasHabilesResolucion: 5,
  },
  propina: {
    sugeridasCentavos: [2_000, 3_000, 5_000],
    minimoCentavos: 500,
    maximoCentavos: 50_000,
    metodos: ['tarjeta'],
    porcentajeParaPersonal: 100,
  },
  calificacion: {
    etiquetas: ['Puntual', 'Muy limpia', 'Amable', 'Cuidadosa', 'Ordenada'],
    umbralAviso: 3,
  },
}
