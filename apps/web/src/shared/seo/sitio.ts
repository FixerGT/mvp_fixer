/** URL pública del sitio. Sin barra final. En desarrollo cae a localhost. */
export const SITIO_URL = (process.env.NEXT_PUBLIC_SITIO_URL ?? 'http://localhost:3000').replace(/\/$/, '')

/** Páginas que se indexan, en orden. La usan el mapa del sitio y el menú. */
export const PAGINAS_PUBLICAS = [
  { ruta: '/', titulo: 'Inicio' },
  { ruta: '/precios', titulo: 'Precios' },
  { ruta: '/preguntas', titulo: 'Preguntas' },
  { ruta: '/garantia', titulo: 'Garantía' },
  { ruta: '/politicas', titulo: 'Políticas' },
  { ruta: '/cobertura', titulo: 'Cobertura' },
  { ruta: '/nosotros', titulo: 'Nosotros' },
  { ruta: '/trabaja', titulo: 'Trabaja con Fixer' },
  { ruta: '/terminos', titulo: 'Términos' },
  { ruta: '/privacidad', titulo: 'Privacidad' },
] as const
