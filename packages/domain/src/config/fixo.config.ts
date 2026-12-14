import { POLITICAS_CLIENTE, type PoliticasCliente } from './politicas'

/**
 * Decisiones de negocio PENDIENTES de confirmar con FIXO.
 * Todo lo que no está definido vive aquí, para cambiarlo sin tocar reglas ni pantallas.
 */
/** Cómo se elige a la persona que va: «Fixer elige» (`rapido`) u `ofertas`. */
export type ModoPedido = 'rapido' | 'ofertas'

export interface FixoConfig {
  momentoPago: 'antes_de_asignar' | 'antes_de_cerrar'
  requisitosCierre: Array<'llamada_cierre' | 'pago_verificado'>
  cancelacion: { motivoObligatorio: boolean }
  retencionDpiDias: number
  clienteAcceso: 'enlace' | 'cuenta'
  horasConfirmacion: number
  retencionFotosDias: number
  radioLlegadaM: number
  /**
   * ¿Hay que verificar la casa (que existe y es del cliente) antes de asignar personal?
   * Se verifica una sola vez por casa: por llamada, foto por WhatsApp o un servicio anterior.
   */
  exigirHogarVerificado: boolean
  /** Cómo se confirma en persona que llegó la persona asignada. */
  llegada: {
    /** Formas de confirmar en persona: el QR que muestra el cliente y el código de 4 dígitos. */
    metodos: Array<'qr' | 'codigo'>
    /** Intentos fallidos (QR o código) antes de bloquear la confirmación en persona y avisar al equipo. */
    intentosMaximos: number
    /** ¿Puede el equipo registrar la llegada a mano (con motivo), el día del servicio? */
    permitirManual: boolean
  }
  metodosPago: Array<'transferencia' | 'tarjeta' | 'efectivo'>
  whatsapp: {
    modo: 'enlace' | 'api'
    numeroAtencion: string
  }
  camposProveedor: Array<'nombre' | 'telefono' | 'municipios' | 'experiencia' | 'disponibilidad'>
  transferencia: {
    banco: string
    tipoCuenta: string
    numero: string
    titular: string
    esEjemplo: boolean
  }
  /** Chat dentro de Fixer entre el cliente y la persona asignada (el equipo lee y media). */
  chat: {
    /** Horas que sigue abierto después de terminar el servicio. Luego queda solo de lectura. */
    horasTrasServicio: number
    /** Largo máximo de un mensaje. */
    maxCaracteres: number
    /** Mensajes por minuto que puede enviar una misma persona (contra abuso). */
    mensajesPorMinuto: number
    /**
     * Días que se guardan los mensajes después de cerrar el chat, como evidencia para reclamos.
     * PENDIENTE de Edgar: la propuesta es 90 días.
     */
    retencionDias: number
    /** ¿Sigue abierto mientras hay un reclamo sin resolver, para que el equipo medie? */
    abiertoDuranteReclamo: boolean
  }
  /** Pin de la casa en el mapa. */
  mapa: {
    /** Mover el pin más de esto (metros) cuenta como cambiar el lugar: la casa se vuelve a verificar. */
    umbralCambioPinM: number
  }
  /** "Voy en camino": ubicación del personal hasta que llega (sin historial) y tiempo estimado. */
  enCamino: {
    /** Cada cuánto se manda la ubicación aunque no se mueva (segundos). */
    intervaloSeg: number
    /** Distancia que, al moverse, manda la ubicación antes del intervalo (metros). */
    distanciaMinM: number
    /** Después de esto (minutos) la última ubicación se muestra como vieja y no se calcula el tiempo. */
    posicionVigenteMin: number
    /** Velocidad media en ciudad para estimar sin servicio de rutas (km/h). */
    velocidadUrbanaKmh: number
    /** Las calles no van en línea recta: distancia en línea recta × este factor. */
    factorDesvio: number
    /** Servicio de rutas abierto (compatible con OSRM), si está configurado. */
    rutas: {
      /** Cuánto se reusa una respuesta para el mismo tramo (segundos). */
      cacheSeg: number
      /** Mínimo entre dos consultas al servicio, para no cargarlo (segundos). */
      intervaloMinSeg: number
      /** Tiempo máximo de espera de una consulta (milisegundos). */
      esperaMaxMs: number
    }
  }
  /**
   * Cómo se elige a la persona. PENDIENTE de Edgar: qué modos existen y cuál es el predeterminado.
   *  - `rapido` («Fixer elige»): el equipo cotiza y Fixer ofrece el servicio a la mejor persona
   *    disponible (zona, horario, calificación; primero la favorita del cliente), que acepta o no.
   *  - `ofertas`: el cliente publica el trabajo y el personal verificado de la zona manda ofertas.
   */
  modos: {
    disponibles: ModoPedido[]
    predeterminado: ModoPedido
    rapido: {
      /** Minutos que tiene la persona para aceptar o rechazar un servicio ofrecido. */
      minutosParaResponder: number
      /** A cuántas personas se ofrece, una tras otra, antes de volver al equipo. */
      maxOfrecimientos: number
      /** ¿Se ofrece solo en cuanto el pago y la casa están verificados? Si no, el equipo toca «Ofrecer». */
      ofrecerAutomatico: boolean
      /** ¿El cliente puede pedir a su persona favorita? */
      permitirFavorita: boolean
      /** ¿El cliente puede pedir que cambiemos a la persona asignada (con motivo)? */
      permitirCambioPersona: boolean
    }
    ofertas: {
      /** Horas que el trabajo recibe ofertas (nunca después de que empiece el día del servicio). */
      horasPublicacion: number
      /** Horas que vale cada oferta para que el cliente la elija. */
      horasVigenciaOferta: number
      /** Ofertas que puede mandar una persona al mismo trabajo (cuentan las retiradas). */
      maxOfertasPorPersona: number
      /** Ofertas vigentes que puede recibir un trabajo. */
      maxOfertasPorSolicitud: number
      /** Precio mínimo y máximo de una oferta (centavos). */
      precioMinimoCentavos: number
      precioMaximoCentavos: number
      /** Comisión de Fixer sobre la oferta (%): el personal ve cuánto recibe. */
      comisionPorcentaje: number
      /** Si nadie oferta a tiempo: pasa solo a «Fixer elige» o avisa al equipo para que intervenga. */
      siNadieOferta: 'pasar_a_rapido' | 'avisar_equipo'
      /** ¿El cliente puede sugerir un precio al publicar? */
      permitirPrecioSugerido: boolean
    }
  }
  /** Limpiezas fijas (todos los días, cada semana o cada 15 días). PENDIENTE de Edgar: descuento y cobro. */
  recurrencia: {
    frecuencias: Array<'diaria' | 'semanal' | 'quincenal'>
    /** Días antes de cada visita en que se crea su solicitud. */
    diasAnticipacion: number
    /** Descuento sugerido al cotizar visitas de una limpieza fija (%). 0 = sin descuento. */
    descuentoPorcentaje: number
  }
  /** Personas favoritas del cliente. */
  favoritas: { maximo: number }
  /** Autoservicio del cliente: cancelar, cambiar la fecha, calificar y propina (`politicas.ts`). */
  politicas: PoliticasCliente
  /**
   * Día a día del personal: ganancias, calificaciones y agenda.
   * PENDIENTE de Edgar (preguntas §2 y §7): la comisión y el reparto.
   */
  personal: {
    /**
     * Comisión de Fixer en «Fixer elige» (% del precio acordado con el cliente). En «Con ofertas»
     * se usa `modos.ofertas.comisionPorcentaje`. Propuesta: la misma de las ofertas.
     */
    comisionRapidoPorcentaje: number
    /** Día en que empieza la semana del resumen de ganancias (0 = domingo, 1 = lunes). */
    inicioSemana: 0 | 1
    /** ¿Ve los últimos comentarios de sus clientes? Siempre sin nombre completo ni teléfono. */
    verComentarios: boolean
    /** Cuántos comentarios recientes ve. */
    comentariosRecientes: number
    /** Días que muestra la agenda, contando hoy. */
    diasAgenda: number
  }
  /**
   * Asignación sugerida (panel) y orden de «Fixer elige»: los dos usan `sugerirPersonas`.
   * Trabajar ese día, turno y municipio, y no tener otro servicio a esa hora, son requisitos:
   * no suman puntos. PENDIENTE de Edgar: los pesos.
   */
  asignacion: {
    pesos: {
      /** Puntos por ser la favorita del cliente. */
      favorita: number
      /** Puntos por cada estrella del promedio (4.8 ★ × 10 = 48). */
      porEstrella: number
      /** Estrellas que se le cuentan a quien todavía no tiene calificaciones. */
      estrellasSinCalificar: number
      /** Puntos que se restan por cada servicio que ya tiene ese día. */
      porServicioDelDia: number
    }
  }
}

export const FIXO_CONFIG: FixoConfig = {
  momentoPago: 'antes_de_asignar',
  requisitosCierre: ['pago_verificado'],
  cancelacion: { motivoObligatorio: true },
  retencionDpiDias: 30,
  clienteAcceso: 'cuenta',
  /** Ventana de garantía: horas para confirmar, pedir un repaso o reportar un daño (BC: 48). */
  horasConfirmacion: 48,
  retencionFotosDias: 30,
  radioLlegadaM: 150,
  exigirHogarVerificado: true,
  llegada: { metodos: ['qr', 'codigo'], intentosMaximos: 5, permitirManual: true },
  metodosPago: ['tarjeta'],
  whatsapp: { modo: 'enlace', numeroAtencion: '30003380' },
  camposProveedor: ['nombre', 'telefono', 'municipios', 'experiencia', 'disponibilidad'],
  transferencia: {
    banco: 'Banco de ejemplo',
    tipoCuenta: 'Monetaria',
    numero: '000-000000-0',
    titular: 'Cuenta de ejemplo',
    esEjemplo: true,
  },
  chat: {
    horasTrasServicio: 24,
    maxCaracteres: 1000,
    mensajesPorMinuto: 20,
    retencionDias: 90,
    abiertoDuranteReclamo: true,
  },
  mapa: { umbralCambioPinM: 100 },
  enCamino: {
    intervaloSeg: 30,
    distanciaMinM: 50,
    posicionVigenteMin: 5,
    velocidadUrbanaKmh: 18,
    factorDesvio: 1.4,
    rutas: { cacheSeg: 120, intervaloMinSeg: 30, esperaMaxMs: 5_000 },
  },
  modos: {
    // La BC fija el precio (tarifario): el modo con ofertas negocia precios y queda apagado.
    // El código y las reglas siguen listos; para encenderlo, agregar 'ofertas' aquí.
    disponibles: ['rapido'],
    predeterminado: 'rapido',
    rapido: {
      minutosParaResponder: 60,
      maxOfrecimientos: 3,
      ofrecerAutomatico: false,
      permitirFavorita: true,
      permitirCambioPersona: true,
    },
    ofertas: {
      horasPublicacion: 24,
      horasVigenciaOferta: 12,
      maxOfertasPorPersona: 2,
      maxOfertasPorSolicitud: 8,
      precioMinimoCentavos: 150_00,
      precioMaximoCentavos: 5_000_00,
      comisionPorcentaje: 15,
      siNadieOferta: 'avisar_equipo',
      permitirPrecioSugerido: true,
    },
  },
  recurrencia: { frecuencias: ['diaria', 'semanal', 'quincenal'], diasAnticipacion: 6, descuentoPorcentaje: 0 },
  favoritas: { maximo: 5 },
  politicas: POLITICAS_CLIENTE,
  personal: {
    comisionRapidoPorcentaje: 15,
    inicioSemana: 1,
    verComentarios: true,
    comentariosRecientes: 5,
    diasAgenda: 7,
  },
  asignacion: {
    pesos: { favorita: 50, porEstrella: 10, estrellasSinCalificar: 3, porServicioDelDia: 8 },
  },
}
