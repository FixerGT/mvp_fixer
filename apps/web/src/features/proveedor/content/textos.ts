/** Textos del día a día del personal. Tú, frases cortas, sin palabras técnicas. */

export const INICIO = {
  titulo: 'Hoy y próximos',
  hoy: 'Hoy',
  sinHoy: 'Sin servicios hoy',
  sinHoyTexto: 'Cuando te asignen uno, lo verás aquí.',
  proximos: 'Próximos',
  sinProximos: 'No tienes servicios en los próximos días.',
  sinServicios: 'Sin servicios por ahora',
  sinServiciosTexto: 'Aquí verás las limpiezas que te asignemos.',
  irDisponibilidad: 'Elegir cuándo trabajas',
  loQueSigue: 'Lo que sigue',
  accesos: 'Tu semana',
  enPausa: 'Tus trabajos están en pausa',
  enPausaTexto: 'No te ofrecemos servicios nuevos. Lo que ya tienes asignado sigue igual.',
  reanudar: 'Reanudar',
} as const

export const ACCESOS = {
  agenda: 'Agenda',
  agendaTexto: 'Tus turnos de los próximos días',
  ganancias: 'Ganancias',
  gananciasSemana: (monto: string) => `${monto} esta semana`,
  calificaciones: 'Calificaciones',
  calificacionTexto: (promedio: string) => `${promedio} de 5`,
  calificacionNueva: 'Todavía no te califican',
  disponibilidad: 'Disponibilidad',
  disponibilidadTexto: 'Días, turnos y zonas',
  disponibilidadPausa: 'En pausa',
} as const

export const PLAZO = {
  quedan: (resto: string) => `Quedan ${resto} para responder`,
  vencio: 'Se venció el tiempo para responder',
  antesDe: (hora: string) => `Antes de las ${hora}`,
  recibes: (monto: string) => `Recibes ${monto}`,
} as const

export const DISPONIBILIDAD = {
  titulo: 'Disponibilidad',
  intro: 'Elige cuándo y dónde trabajas. Solo te ofrecemos servicios en esos días, turnos y municipios.',
  pausa: 'Pausar trabajos',
  pausaTexto: 'En pausa no te ofrecemos servicios ni ves trabajos nuevos. Lo que ya tienes asignado sigue igual.',
  pausada: 'Pausaste tus trabajos.',
  reanudada: 'Listo, otra vez te ofrecemos trabajos.',
  semana: 'Días y turnos',
  semanaAyuda: 'Un día sin turnos es tu día libre de la semana.',
  municipios: 'Municipios',
  municipiosAyuda: 'Donde aceptas trabajos.',
  diasLibres: 'Días libres',
  diasLibresAyuda: 'Días puntuales en que no trabajas, por ejemplo un trámite o vacaciones.',
  fechaLibre: 'Fecha',
  agregar: 'Agregar',
  quitar: (fecha: string) => `Quitar ${fecha}`,
  sinDiasLibres: 'No tienes días libres apartados.',
  guardar: 'Guardar',
  guardada: 'Guardamos tu disponibilidad.',
  fechaPasada: 'Elige una fecha de hoy en adelante.',
} as const

export const AGENDA = {
  titulo: 'Agenda',
  intro: 'Hoy y los próximos días, turno por turno.',
  hoy: 'Hoy',
  diaLibre: 'Día libre',
  noTrabaja: 'No trabajas este día',
  libre: 'Libre',
  noTrabajaTurno: 'No trabajas en este turno',
  cliente: (nombre: string) => `Con ${nombre}`,
  abrir: 'Abrir servicio',
  mensajes: 'Mensajes',
  comoLlegar: 'Cómo llegar',
  sinDireccion: 'La dirección aparece el día anterior',
  cambiar: 'Cambiar disponibilidad',
  ponerEnCalendario: 'Poner en mi calendario',
  suscribir: 'Suscribir mi calendario',
  descargar: 'Descargar mi calendario',
} as const

export const GANANCIAS = {
  titulo: 'Ganancias',
  semana: 'Esta semana',
  mes: 'Este mes',
  servicios: (n: number) => (n === 1 ? '1 servicio completado' : `${n} servicios completados`),
  propinas: (monto: string) => `Propinas: ${monto}`,
  porConfirmar: (monto: string, n: number) =>
    `${monto} por confirmar (${n === 1 ? '1 servicio' : `${n} servicios`})`,
  comision: (rapido: number, ofertas: number) =>
    rapido === ofertas
      ? `Fixer se queda con el ${rapido} % de cada servicio.`
      : `Fixer se queda con el ${rapido} % cuando te elegimos y con el ${ofertas} % en tus ofertas.`,
  propinasTuyas: (pct: number) => `Las propinas son ${pct} % tuyas.`,
  cuenta: 'Un servicio cuenta cuando el cliente lo confirma o pasa el plazo sin reclamo.',
  lista: 'Por servicio, este mes',
  vacio: 'Sin ganancias este mes',
  vacioTexto: 'Cuando completes un servicio, lo verás aquí.',
  precio: 'Precio',
  comisionLinea: (pct: number) => `Comisión (${pct} %)`,
  recibes: 'Recibes',
  propina: 'Propina',
  total: 'Total',
  cargo: 'Cargo por cancelación',
  estado: {
    ganado: 'Completado',
    por_confirmar: 'Por confirmar',
    con_reclamo: 'Con reclamo',
  },
} as const

export const CALIFICACIONES = {
  titulo: 'Calificaciones',
  asiTeVen: 'Así te ven los clientes.',
  deCinco: 'de 5',
  calificaciones: (n: number) => (n === 1 ? '1 calificación' : `${n} calificaciones`),
  servicios: (n: number) => (n === 1 ? '1 servicio' : `${n} servicios`),
  nueva: 'Todavía no te califican. Tu primera calificación aparece aquí.',
  destacan: 'Lo que más destacan',
  comentarios: 'Últimos comentarios',
  sinComentarios: 'Todavía no hay comentarios.',
  estrellas: (n: number) => `${n} de 5 estrellas`,
  clienteDe: (nombre: string | null, lugar: string) => (nombre ? `${nombre} · ${lugar}` : lugar),
} as const
