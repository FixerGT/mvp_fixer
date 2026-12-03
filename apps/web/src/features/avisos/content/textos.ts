/** Textos del centro de avisos. Tú, frases cortas. */
export const AVISOS = {
  titulo: 'Avisos',
  campana: (n: number) => (n === 0 ? 'Avisos' : n === 1 ? 'Avisos, 1 sin leer' : `Avisos, ${n} sin leer`),
  marcarTodo: 'Marcar todo como leído',
  vacio: 'Sin avisos por ahora',
  vacioTexto: 'Aquí te contamos cada paso de tus servicios.',
  nuevo: 'Nuevo',
  cargando: 'Cargando tus avisos…',
  entendido: 'Entendido',
  personalTitulo: 'Cambios en tus servicios',
} as const
