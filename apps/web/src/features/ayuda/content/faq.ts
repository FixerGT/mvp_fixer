import type { PreguntaAyuda } from '@/features/buscador/model/buscar'

/** Preguntas del equipo según lo que hace la demo hoy. */
export const PREGUNTAS_FAQ: PreguntaAyuda[] = [
  {
    id: 'cotizar',
    pregunta: '¿Cómo cotizo una solicitud?',
    respuesta:
      'Abre la solicitud en la bandeja. En Cotización escribe el monto en quetzales y un detalle breve. Al guardar, el cliente ve la cotización en su enlace.',
    palabrasClave: 'cotización monto precio',
  },
  {
    id: 'pago',
    pregunta: '¿Cómo verifico un comprobante?',
    respuesta:
      'Cuando el cliente sube la boleta, la solicitud queda en confirmada con el comprobante en revisión. Revísalo y marca verificado o recházalo con un motivo claro.',
    palabrasClave: 'pago transferencia boleta',
  },
  {
    id: 'asignar',
    pregunta: '¿Cómo asigno una proveedora?',
    respuesta:
      'Con la solicitud confirmada, entra a Asignación y elige quien cubre el municipio y la fecha. Si choca con otro servicio ese día, Fixer te avisa.',
    palabrasClave: 'proveedora agenda choque',
  },
  {
    id: 'cerrar',
    pregunta: '¿Cómo cierro una solicitud?',
    respuesta:
      'Después de finalizada, registra la llamada de cierre y luego usa Cerrar cuando el cliente quedó conforme o ya no contesta.',
    palabrasClave: 'llamada cierre conforme',
  },
  {
    id: 'cancelar',
    pregunta: '¿Cómo cancelo una solicitud?',
    respuesta:
      'Mientras no esté en curso, puedes cancelar desde el detalle con un motivo. El cliente lo ve en su seguimiento.',
    palabrasClave: 'anular cliente',
  },
  {
    id: 'postulaciones',
    pregunta: '¿Cómo reviso postulaciones?',
    respuesta:
      'En Postulaciones ves candidatas nuevas. Mueve cada una por etapa y deja notas; al aprobar se crea la proveedora.',
    palabrasClave: 'CV entrevista candidatas',
  },
  {
    id: 'cliente',
    pregunta: '¿Qué ve el cliente?',
    respuesta:
      'El cliente abre su enlace /s/… para cotización, pago, seguimiento y evaluación. En Mi hogar puede guardar propiedades y ver sus solicitudes.',
    palabrasClave: 'enlace token mi hogar',
  },
]