import type { FixoConfig } from '@fixer/domain'

/**
 * Resumen de docs/decisiones-para-edgar.md para el panel del recorrido.
 * Lo que dice "En la demo" sale de la configuración, así no se desactualiza.
 */
export interface OpcionDecision {
  nombre: string
  aFavor: string
  enContra: string
}

export interface DecisionEdgar {
  id: string
  pregunta: string
  enDemo: (c: FixoConfig) => string
  sugerencia: string
  opciones: OpcionDecision[]
  /** Lo que todavía no tiene respuesta. */
  falta?: string[]
}

export const DECISIONES_EDGAR: DecisionEdgar[] = [
  {
    id: 'pago',
    pregunta: '¿Cuándo paga el cliente?',
    enDemo: (c) =>
      c.momentoPago === 'antes_de_asignar'
        ? 'Antes de asignar al personal'
        : 'Después del servicio, antes de cerrar',
    sugerencia:
      'Antes de asignar para clientes nuevos; después del servicio solo para clientes con buen historial.',
    opciones: [
      {
        nombre: 'Antes de asignar',
        aFavor: 'Nadie sale sin pago y no quedan cobros pendientes.',
        enContra: 'Más difícil para quien todavía no nos conoce.',
      },
      {
        nombre: 'Después del servicio',
        aFavor: 'El cliente paga lo que ya vio.',
        enContra: 'Riesgo de no pago y hay que perseguir cobros.',
      },
      {
        nombre: 'Anticipo y saldo',
        aFavor: 'Equilibra riesgo y confianza.',
        enContra: 'Dos comprobantes por servicio que revisar.',
      },
    ],
  },
  {
    id: 'cierre',
    pregunta: '¿Qué se pide para cerrar un servicio?',
    enDemo: (c) => {
      const partes = c.requisitosCierre.map((r) =>
        r === 'llamada_cierre' ? 'llamada de cierre' : 'pago verificado',
      )
      return partes.length
        ? partes.join(' y ').replace(/^./, (l) => l.toUpperCase())
        : 'Nada adicional'
    },
    sugerencia:
      'Llamar a cada cliente al inicio, mientras aprendemos. Con más volumen, llamar solo si la calificación es baja.',
    opciones: [
      {
        nombre: 'Llamada y pago verificado',
        aFavor: 'Asegura la calidad y el cobro.',
        enContra: 'Toma tiempo del equipo.',
      },
      {
        nombre: 'Solo la llamada',
        aFavor: 'Más rápido.',
        enContra: 'El cobro queda fuera del cierre.',
      },
      {
        nombre: 'Solo la calificación del cliente',
        aFavor: 'Crece sin más personas en el equipo.',
        enContra: 'Muchos clientes no califican.',
      },
    ],
  },
  {
    id: 'cancelacion',
    pregunta: '¿Cómo se cancela?',
    enDemo: (c) =>
      c.cancelacion.motivoObligatorio
        ? 'Antes de que empiece el servicio, con motivo'
        : 'Antes de que empiece el servicio',
    sugerencia: 'Definir un cargo solo para cancelaciones de último momento.',
    opciones: [],
    falta: [
      '¿Hay cargo si se cancela con menos de 24 horas?',
      '¿Se devuelve el pago completo?',
      '¿Quién puede cancelar: el cliente, el equipo o ambos?',
    ],
  },
  {
    id: 'llegada',
    pregunta: '¿Cómo sabemos que llegó la persona correcta y que el cliente estaba?',
    enDemo: (c) => {
      const qr = c.llegada.metodos.includes('qr')
      const pin = c.llegada.metodos.includes('pin')
      const base = qr && pin ? 'QR del cliente con PIN de respaldo' : qr ? 'Solo QR' : 'Solo PIN'
      return c.llegada.permitirManual
        ? `${base}; el equipo puede registrarla a mano con motivo`
        : base
    },
    sugerencia:
      'QR con PIN de respaldo. El código sirve solo ese día, se bloquea tras varios intentos y el equipo nunca lo ve.',
    opciones: [
      {
        nombre: 'QR y PIN',
        aFavor: 'Prueba tres cosas a la vez y funciona aunque falle la cámara.',
        enContra: 'El cliente necesita su teléfono a mano.',
      },
      {
        nombre: 'Solo PIN',
        aFavor: 'Se dicta en voz alta.',
        enContra: 'Se puede pasar por teléfono a alguien que no está.',
      },
      {
        nombre: 'Ubicación del teléfono',
        aFavor: 'No le pide nada al cliente.',
        enContra: 'No prueba que el cliente estaba y se puede falsear.',
      },
      {
        nombre: 'Foto en la puerta',
        aFavor: 'Queda una imagen.',
        enContra: 'Es invasivo y guarda fotos de la casa.',
      },
    ],
    falta: ['Si el cliente no está: ¿se cobra la visita y cuánto espera el personal?'],
  },
  {
    id: 'direccion',
    pregunta: '¿Cómo sabemos que la dirección existe?',
    enDemo: (c) =>
      c.exigirDireccionVerificada
        ? 'Llamada o foto por WhatsApp; sin verificar no se asigna'
        : 'Llamada o foto por WhatsApp; se puede asignar sin verificar',
    sugerencia: 'Verificar una vez por dirección y volver a hacerlo solo si el cliente la cambia.',
    opciones: [
      {
        nombre: 'Llamada del equipo',
        aFavor: 'Confirma dirección, referencias y persona.',
        enContra: 'Toma tiempo.',
      },
      {
        nombre: 'Foto de la fachada',
        aFavor: 'Rápida y ayuda al personal a reconocer la casa.',
        enContra: 'Es una foto de la casa: hay que cuidarla.',
      },
      {
        nombre: 'Punto en el mapa',
        aFavor: 'Ayuda a llegar.',
        enContra: 'No prueba que la casa exista.',
      },
      {
        nombre: 'Servicio anterior',
        aFavor: 'No hay que repetir nada.',
        enContra: 'Solo sirve para quien ya nos usó.',
      },
    ],
  },
  {
    id: 'tamano',
    pregunta: '¿Pedimos el tamaño de la casa?',
    enDemo: (c) => (c.pedirTamano ? 'Por rangos y opcional' : 'No se pide'),
    sugerencia:
      'Rangos opcionales y seguir cotizando por habitaciones, baños y niveles, que la gente sí sabe.',
    opciones: [
      {
        nombre: 'No pedirlo',
        aFavor: 'Formulario más corto.',
        enContra: 'Cotizaciones menos precisas.',
      },
      {
        nombre: 'Rangos opcionales',
        aFavor: 'Fácil de responder.',
        enContra: 'Sigue siendo aproximado.',
      },
      {
        nombre: 'Metros exactos',
        aFavor: 'Más preciso en teoría.',
        enContra: 'Casi nadie los sabe: se inventan.',
      },
    ],
  },
  {
    id: 'personal',
    pregunta: '¿Qué datos guardamos del personal?',
    enDemo: () => 'Nombre, teléfono, municipios y si está activo',
    sugerencia: 'Agregar una foto para que el cliente reconozca a quien llega.',
    opciones: [],
    falta: [
      '¿Pedimos DPI y antecedentes? Hay que decidir dónde se guardan y quién los ve.',
      '¿Experiencia, referencias y horario de cada semana?',
    ],
  },
  {
    id: 'whatsapp',
    pregunta: '¿Cómo usamos WhatsApp?',
    enDemo: (c) =>
      c.whatsapp.modo === 'enlace' ? 'Botón con mensaje listo' : 'Mensajes automáticos',
    sugerencia:
      'Los mensajes automáticos hacen falta para mandar el código de acceso; mientras tanto, por SMS.',
    opciones: [
      {
        nombre: 'Botón con mensaje listo',
        aFavor: 'Gratis e inmediato.',
        enContra: 'Fixer no puede escribir primero ni mandar códigos.',
      },
      {
        nombre: 'Mensajes automáticos',
        aFavor: 'Códigos, avisos de «Rosa va en camino» y recordatorios.',
        enContra: 'Costo por conversación y aprobación de Meta.',
      },
    ],
  },
]

/** Lo que no depende del negocio y ya funciona así. */
export const YA_RESUELTO: string[] = [
  'El cliente entra con su teléfono y un código, sin contraseñas.',
  'El código es de un solo uso, vence en 10 minutos y admite 5 intentos.',
  'Cada acción queda en una bitácora que nadie puede editar.',
  'Los códigos de llegada y de acceso nunca quedan en la bitácora.',
  'Solo pedimos los datos necesarios y «Mis datos» explica cada uno.',
]
