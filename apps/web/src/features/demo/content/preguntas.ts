import { FIXO_CONFIG as C, formatoQ } from '@fixer/domain'

const P = C.politicas
const cargoTardio =
  P.cancelacion.cargoTardio.tipo === 'porcentaje'
    ? `el ${P.cancelacion.cargoTardio.valor} %`
    : formatoQ(P.cancelacion.cargoTardio.centavos)

/**
 * Resumen de `docs/preguntas-para-edgar.md` para el panel del recorrido.
 * Las secciones y las preguntas siguen el mismo orden que el documento; `preguntas.test.ts`
 * revisa que no se desincronicen. Lo que sale de la configuración se lee de `FIXO_CONFIG`.
 */
export interface PreguntaEdgar {
  /** Empieza con el texto en negritas del documento. */
  pregunta: string
  /** Lo que hoy hace la propuesta, si ya hay una. */
  hoy?: string
}

export interface SeccionPreguntas {
  titulo: string
  preguntas: PreguntaEdgar[]
}

export const FUENTE_PREGUNTAS = 'docs/preguntas-para-edgar.md'

export const PREGUNTAS_EDGAR: readonly SeccionPreguntas[] = [
  {
    titulo: 'Modelo de negocio',
    preguntas: [
      {
        pregunta: '¿Cómo gana Fixer?',
        hoy: 'Se cobra al cliente un precio y se le paga al personal aparte.',
      },
      {
        pregunta: '¿Quién fija el precio?',
        hoy: 'Precio «desde» más extras; el equipo cotiza el final.',
      },
      {
        pregunta: '¿Qué servicios lanzamos primero?',
        hoy: 'Cocina y baños limpios, Express y Esencial, con patio y área de mascotas aparte.',
      },
      {
        pregunta:
          'Servicios recurrentes: ¿descuento, cobro por visita o por mes, siempre la misma persona?',
      },
      {
        pregunta: '¿En qué municipios arrancamos?',
        hoy: 'Guatemala, Mixco, Villa Nueva y otros cercanos.',
      },
    ],
  },
  {
    titulo: 'Pagos',
    preguntas: [
      {
        pregunta: '¿Cuándo paga el cliente?',
        hoy:
          C.momentoPago === 'antes_de_asignar'
            ? 'Antes de asignar al personal.'
            : 'Antes de cerrar el servicio.',
      },
      {
        pregunta: '¿Cómo paga?',
        hoy: 'Transferencia con comprobante y efectivo con contraste de montos.',
      },
      { pregunta: 'Efectivo: ¿se permite, quién lo recibe y cómo llega a Fixer?' },
      { pregunta: '¿Factura? ¿FEL por cada servicio y a nombre de quién?' },
      {
        pregunta: '¿Cuándo se le paga al personal?',
        hoy: `Cuando el cliente confirma o pasan ${C.horasConfirmacion} horas sin reclamo.`,
      },
      {
        pregunta: '¿Propina?',
        hoy: `Opcional al calificar: ${P.propina.sugeridasCentavos.map(formatoQ).join(', ')} u otro monto; ${P.propina.porcentajeParaPersonal} % para el personal.`,
      },
    ],
  },
  {
    titulo: 'Cancelaciones y ausencias',
    preguntas: [
      {
        pregunta: '¿Hasta cuándo se cancela sin cargo?',
        hoy: `Hasta ${P.cancelacion.horasSinCargo} horas antes del turno; el cliente lo ve antes de confirmar.`,
      },
      {
        pregunta: 'Si el cliente cancela tarde, ¿se cobra algo?',
        hoy: `Con precio aceptado, ${cargoTardio}; ${P.cancelacion.porcentajeParaPersonal} % del cargo para el personal.`,
      },
      {
        pregunta: 'Si el cliente no está en casa: ¿cuánto espera el personal y se cobra la visita?',
      },
      { pregunta: 'Si el personal no llega o cancela: ¿se reasigna, se compensa al cliente?' },
      {
        pregunta: '¿Se puede reprogramar?',
        hoy: `Hasta ${P.reprogramacion.maximas} veces, hasta ${P.reprogramacion.horasAntes} horas antes y a ${P.reprogramacion.diasMaximos} días como máximo.`,
      },
      {
        pregunta: '¿La persona asignada tiene que aceptar la nueva fecha?',
        hoy: 'Si sigue libre se queda; si no, queda libre y el equipo asigna a otra.',
      },
    ],
  },
  {
    titulo: 'Llegada y verificación',
    preguntas: [
      {
        pregunta: '¿Cómo confirmamos que llegó la persona correcta y que el cliente estaba?',
        hoy: 'QR o código de 4 dígitos, con hora y distancia; si no hay nadie, foto de la fachada.',
      },
      {
        pregunta: 'Fotos antes y después: ¿mínimo 3 de cada una y las ve el cliente?',
        hoy: 'Mínimo 3 y 3.',
      },
      {
        pregunta: '¿Cuánto tiempo tiene el cliente para reclamar?',
        hoy: `${C.horasConfirmacion} horas; si no responde, se confirma solo.`,
      },
      { pregunta: '¿Quién resuelve los reclamos y con qué criterio?' },
      { pregunta: '¿Qué pasa con el personal que acumula reclamos?' },
      {
        pregunta: '¿Verificamos que la dirección existe antes del primer servicio?',
        hoy: C.exigirHogarVerificado
          ? 'Una vez por casa; sin verificar no se asigna.'
          : 'Una vez por casa; se puede asignar sin verificar.',
      },
      {
        pregunta: '¿Puede el equipo marcar una llegada a mano?',
        hoy: C.llegada.permitirManual ? 'Sí, con motivo obligatorio.' : 'No.',
      },
    ],
  },
  {
    titulo: 'Ubicación, mapa y tiempo de llegada',
    preguntas: [
      {
        pregunta: '¿Pedimos al cliente marcar su casa en el mapa?',
        hoy: 'Sí, con un pin opcional.',
      },
      {
        pregunta: '¿Desde cuándo ve el personal la dirección exacta?',
        hoy: 'Desde el día anterior; se oculta 2 horas después de terminar.',
      },
      {
        pregunta: '"Voy en camino": ¿le parece la propuesta?',
        hoy: 'Ubicación solo desde que sale hasta que llega; no se guarda.',
      },
      {
        pregunta: 'Mapas: ¿abiertos o Google Maps?',
        hoy: 'Mapas abiertos (MapLibre), sin costo al inicio.',
      },
      {
        pregunta: 'Detalles del pin y de "Voy en camino"',
        hoy: `Mover el pin más de ${C.mapa.umbralCambioPinM} m pide verificar de nuevo; ${C.enCamino.velocidadUrbanaKmh} km/h en ciudad.`,
      },
      { pregunta: 'Proveedor de mapas para producción: ¿MapTiler u otro?' },
    ],
  },
  {
    titulo: 'Comunicación',
    preguntas: [
      {
        pregunta: 'Chat entre cliente y personal: ¿de acuerdo con la propuesta?',
        hoy: `Dentro de Fixer, sin números; ${C.chat.horasTrasServicio} h después del servicio; se guarda ${C.chat.retencionDias} días.`,
      },
      { pregunta: 'WhatsApp: ¿qué avisos manda Fixer y con qué número?' },
      { pregunta: 'Atención al cliente: ¿horario, quién contesta y por dónde?' },
    ],
  },
  {
    titulo: 'Personal (proveedores)',
    preguntas: [
      { pregunta: 'Requisitos para entrar: ¿DPI, antecedentes, referencias, entrevista?' },
      { pregunta: '¿Quién aprueba las postulaciones y en cuánto tiempo?' },
      { pregunta: '¿Capacitación? ¿Uniforme?' },
      {
        pregunta: '¿Foto y "identidad verificada" visibles para el cliente?',
        hoy: 'Sí, para que sepa quién llega.',
      },
      { pregunta: 'Relación laboral: ¿empleados, contratistas o independientes?' },
      { pregunta: 'Materiales: ¿quién pone los productos de limpieza?' },
      { pregunta: 'Disponibilidad: ¿el personal elige horarios y zonas, o asigna Fixer?' },
    ],
  },
  {
    titulo: 'Procedimientos del equipo',
    preguntas: [
      { pregunta: '¿Quiénes usan el panel y con qué permisos?' },
      {
        pregunta: '¿El equipo crea solicitudes a nombre del cliente cuando llama por teléfono?',
        hoy: 'Sí, desde el panel.',
      },
      {
        pregunta: 'Llamada de cierre: ¿siempre o solo con evaluación baja?',
        hoy: `El panel avisa con ${P.calificacion.umbralAviso} estrellas o menos.`,
      },
      { pregunta: '¿Qué reportes necesita ver Edgar?' },
      {
        pregunta: '¿Qué etiquetas ofrecemos al calificar?',
        hoy: `${P.calificacion.etiquetas.join(', ')}. El personal solo ve su promedio.`,
      },
    ],
  },
  {
    titulo: 'Datos y legal',
    preguntas: [
      { pregunta: 'Aviso de privacidad y términos: ¿quién los redacta y revisa?' },
      {
        pregunta: '¿Cuánto tiempo guardamos fotos, comprobantes y DPI?',
        hoy: `Fotos ${C.retencionFotosDias} días sin reclamo; DPI ${C.retencionDpiDias} días.`,
      },
      { pregunta: '¿Seguro o garantía por daños durante el servicio?' },
    ],
  },
  {
    titulo: 'Lanzamiento',
    preguntas: [
      { pregunta: '¿Fecha objetivo para clientes reales?' },
      { pregunta: '¿Piloto cerrado o abierto?' },
      { pregunta: '¿Dominio? ¿fixer.gt para todo?' },
      { pregunta: '¿Presupuesto mensual para servicios externos?' },
    ],
  },
  {
    titulo: '«Fixer elige», «Con ofertas» y pedir en 1 toque',
    preguntas: [
      {
        pregunta: '¿Qué modos lanzamos?',
        hoy: `Disponibles: ${C.modos.disponibles.length}; predeterminado «Fixer elige».`,
      },
      {
        pregunta: '«Fixer elige»: ¿cuánto tiempo tiene la persona para aceptar?',
        hoy: `${C.modos.rapido.minutosParaResponder} minutos; hasta ${C.modos.rapido.maxOfrecimientos} personas y luego el equipo.`,
      },
      {
        pregunta: '¿Ofrecemos solos o el equipo da el clic?',
        hoy: C.modos.rapido.ofrecerAutomatico ? 'Automático.' : 'El equipo da el clic.',
      },
      {
        pregunta: '«Con ofertas»: ¿cuánto tiempo recibe ofertas y cuánto vale cada una?',
        hoy: `${C.modos.ofertas.horasPublicacion} h la publicación y ${C.modos.ofertas.horasVigenciaOferta} h cada oferta.`,
      },
      {
        pregunta: '¿Límites de ofertas?',
        hoy: `${C.modos.ofertas.maxOfertasPorPersona} por persona y ${C.modos.ofertas.maxOfertasPorSolicitud} por trabajo.`,
      },
      {
        pregunta: '¿Precio mínimo y máximo de una oferta?',
        hoy: `Entre Q${C.modos.ofertas.precioMinimoCentavos / 100} y Q${C.modos.ofertas.precioMaximoCentavos / 100}.`,
      },
      {
        pregunta: '¿Comisión de Fixer en «Con ofertas»?',
        hoy: `${C.modos.ofertas.comisionPorcentaje} % de la oferta.`,
      },
      {
        pregunta: 'Si nadie oferta a tiempo',
        hoy: C.modos.ofertas.siNadieOferta === 'avisar_equipo' ? 'Avisamos al equipo.' : 'Pasa a «Fixer elige».',
      },
      { pregunta: '¿El cliente puede pedir otra persona?', hoy: 'Sí, con motivo, antes de que salga.' },
      {
        pregunta: 'Limpiezas fijas',
        hoy: `Descuento: ${C.recurrencia.descuentoPorcentaje} %.`,
      },
      {
        pregunta: '¿Cuántas favoritas puede guardar un cliente?',
        hoy: `Hasta ${C.favoritas.maximo}.`,
      },
    ],
  },
  {
    titulo: 'Día a día del personal',
    preguntas: [
      {
        pregunta: '¿Qué comisión cobra Fixer en «Fixer elige»?',
        hoy: `${C.personal.comisionRapidoPorcentaje} % del precio acordado.`,
      },
      { pregunta: '¿La propina es completa para la persona?', hoy: 'Sí, 100 %.' },
      { pregunta: '¿Cuándo y cómo se le paga?' },
      {
        pregunta: 'Si nunca llenó su disponibilidad, ¿qué suponemos?',
        hoy: 'Lunes a sábado, mañana y tarde, en los municipios de su ficha.',
      },
      {
        pregunta: '¿Puede pausar sus trabajos cuando quiera?',
        hoy: 'Sí; en pausa no recibe ofrecimientos. Lo ya asignado sigue en pie.',
      },
      {
        pregunta: '¿Ve los comentarios de sus clientes?',
        hoy: C.personal.verComentarios ? `Sí, los últimos ${C.personal.comentariosRecientes}, sin teléfono.` : 'No.',
      },
    ],
  },
  {
    titulo: 'Operación del equipo',
    preguntas: [
      {
        pregunta: '¿Qué pesa más al sugerir a quién asignar?',
        hoy: `Favorita +${C.asignacion.pesos.favorita}, +${C.asignacion.pesos.porEstrella} por estrella y −${C.asignacion.pesos.porServicioDelDia} por servicio del día.`,
      },
      {
        pregunta: 'A quien aún no tiene calificaciones, ¿cuántas estrellas le contamos?',
        hoy: `${C.asignacion.pesos.estrellasSinCalificar} estrellas.`,
      },
      {
        pregunta: '¿Quién del equipo puede ver la ficha completa del cliente?',
        hoy: 'Agentes y administradores, sin dirección exacta.',
      },
      { pregunta: '¿Qué reportes necesita ver cada semana?' },
    ],
  },
]

/** Lo que no necesita a Edgar: ya está aplicado o propuesto. */
export const YA_RESUELTO: readonly string[] = [
  'acceso con teléfono + código, sin contraseñas;',
  'bitácora que no se puede editar;',
  'códigos fuera de la bitácora;',
  'datos mínimos;',
  'copia de seguridad de la base.',
]
