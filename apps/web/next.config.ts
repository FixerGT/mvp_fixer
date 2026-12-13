import path from 'node:path'
import type { NextConfig } from 'next'

/**
 * Política de contenido para todo el sitio. Sin nonce: con el prerenderizado parcial, los scripts del
 * cascarón estático no pueden llevarlo. Cierra lo que sí se puede cerrar: nada de objetos, nada de
 * otros orígenes para scripts, formularios o marcos, y solo se conecta a este sitio, a la API y a los
 * mosaicos del mapa. `unsafe-inline` queda para los scripts que Next inserta al hidratar.
 */
const API = process.env.NEXT_PUBLIC_FIXER_API_URL ?? ''
const DEV = process.env.NODE_ENV === 'development'
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://tile.openstreetmap.org ${API}`.trim(),
  "font-src 'self'",
  `connect-src 'self' https://tile.openstreetmap.org ${API}${DEV ? ' ws: wss:' : ''}`.trim(),
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ')

/**
 * Cabeceras de seguridad base. La CSP la afina el agente de seguridad
 * (GSAP se sirve desde el bundle, sin CDNs externos).
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // /demo muestra las pantallas reales en un marco del mismo sitio. Otro sitio no puede enmarcarlas.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // camera=(self): quien llega a la casa escanea con la cámara trasera el QR de llegada que le
  // muestra el cliente (`/proveedor/servicio/[id]`). Solo este sitio la usa; ningún iframe ni
  // sitio de terceros. Si se bloquea, la pantalla pasa al código de 4 dígitos.
  // geolocation=(self): al marcar "Llegué" se mide la distancia a la casa, el cliente puede fijar
  // su casa con "Usar mi ubicación" y, con "Voy en camino", el personal comparte su última ubicación
  // hasta llegar (no se guarda el recorrido). Sin permiso, todo funciona con menos detalle.
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Content-Security-Policy', value: CSP },
]

const nextConfig: NextConfig = {
  // Para el contenedor (infra/docker/web.Dockerfile): `.next/standalone` trae solo lo necesario, sin node_modules.
  // Fuera del contenedor no cambia nada. La raíz del monorepo entra al análisis para incluir los paquetes @fixer/*.
  ...(process.env.FIXER_STANDALONE === '1'
    ? { output: 'standalone' as const, outputFileTracingRoot: path.join(process.cwd(), '../..') }
    : {}),
  // Carpeta de salida aparte para correr pruebas sin tocar el servidor de desarrollo que ya esté abierto.
  distDir: process.env.FIXER_DIST_DIR || '.next',
  // FIXER_DEV_ORIGENES: otros equipos que abren el servidor de desarrollo (p. ej. el teléfono por Tailscale).
  allowedDevOrigins: ['127.0.0.1', 'localhost', ...(process.env.FIXER_DEV_ORIGENES?.split(',').map((o) => o.trim()).filter(Boolean) ?? [])],
  cacheComponents: true,
  // El botón flotante de Next tapa "Reiniciar demo".
  devIndicators: false,
  partialPrefetching: true,
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@fixer/domain', '@fixer/data', '@fixer/brand'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async redirects() {
    return [
      // El enlace viejo para crear cuenta ahora tiene su propia ruta. Next pasa la consulta tal cual,
      // así que `siguiente` se conserva.
      {
        source: '/ingresar',
        has: [{ type: 'query', key: 'modo', value: 'crear' }],
        destination: '/crear-cuenta',
        permanent: false,
      },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Service worker (`public/sw.js`): el navegador siempre pide la versión nueva, se lee como
      // JavaScript y solo puede pedir a este mismo sitio. Vive en la raíz, así que su alcance ya es
      // `/` y no hace falta `Service-Worker-Allowed`. Permissions-Policy no lo afecta (no usa
      // cámara, ubicación ni pagos) y no hay una CSP global que lo bloquee.
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ]
  },
}

export default nextConfig
