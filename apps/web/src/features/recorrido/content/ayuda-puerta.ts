import type { PuertaRecorrido } from '../model/recorrido'

export interface PuntoAyuda {
  pregunta: string
  respuesta: string
}

/** Respuestas cortas del signo ?. El recorrido se abre desde el mismo cuadro. */
export const AYUDA_PUERTA: Record<
  PuertaRecorrido,
  { titulo: string; intro: string; puntos: readonly PuntoAyuda[] }
> = {
  cliente: {
    titulo: 'Ayuda',
    intro: 'Qué poner y para qué sirve lo que ves en Mi hogar.',
    puntos: [
      {
        pregunta: '¿Qué dato pongo de mi casa?',
        respuesta: 'Un nombre corto, la dirección y el pin en el mapa. Se guarda una sola vez.',
      },
      {
        pregunta: '¿Para qué es pedir una limpieza?',
        respuesta: 'Ahí eliges la casa, el servicio, el día y el turno.',
      },
      {
        pregunta: '¿Dónde cambio mis datos o salgo?',
        respuesta: 'En el menú con tu nombre: Mis datos y, al final, Cerrar sesión.',
      },
    ],
  },
  proveedor: {
    titulo: 'Ayuda',
    intro: 'Qué mirar al entrar a tus servicios.',
    puntos: [
      {
        pregunta: '¿Dónde veo el trabajo de hoy?',
        respuesta: 'Arriba, en Hoy y próximos. Si no hay nada, el día está libre.',
      },
      {
        pregunta: '¿Qué pongo en disponibilidad?',
        respuesta: 'Los días, los turnos y los municipios donde puedes trabajar.',
      },
      {
        pregunta: '¿Dónde cambio mi teléfono o salgo?',
        respuesta: 'En el menú con tu nombre. El teléfono es con el que entras.',
      },
    ],
  },
  equipo: {
    titulo: 'Ayuda',
    intro: 'Qué es cada lista del equipo.',
    puntos: [
      {
        pregunta: '¿Qué es una solicitud?',
        respuesta: 'Un servicio que pidió un cliente. Se sigue con el código FX-.',
      },
      {
        pregunta: '¿Qué es una postulación?',
        respuesta: 'Alguien que quiere unirse. La referencia es PO- y pasa por etapas, en orden.',
      },
      {
        pregunta: '¿Dónde cambio mi nombre o salgo?',
        respuesta: 'En el menú con tu nombre. El teléfono y el rol no se cambian ahí.',
      },
    ],
  },
}
