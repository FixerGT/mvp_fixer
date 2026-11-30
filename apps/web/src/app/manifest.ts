import { color } from '@fixer/brand'
import type { MetadataRoute } from 'next'

/**
 * Para instalar Fixer en el teléfono (Android ahora; Expo después).
 * `/abrir` lleva a cada quien a su pantalla: Mi hogar, servicios del personal o el panel.
 * Íconos generados desde el logo con `pnpm --filter @fixer/web iconos`.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Fixer',
    short_name: 'Fixer',
    description: 'Limpieza de casas en Guatemala con personal verificado.',
    lang: 'es-GT',
    dir: 'ltr',
    start_url: '/abrir',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: color.fondo,
    theme_color: color.anil,
    categories: ['lifestyle'],
    icons: [
      { src: '/iconos/icono-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/iconos/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/iconos/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
