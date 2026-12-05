import type { NextConfig } from 'next'

/**
 * Cabeceras de seguridad base. La CSP la afina el agente de seguridad
 * (GSAP se sirve desde el bundle, sin CDNs externos).
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // El recorrido /demo muestra las pantallas reales dentro de un marco del mismo sitio, y solo
  // existe en modo de prueba. Sin modo de prueba, ninguna página se puede enmarcar.
  {
    key: 'X-Frame-Options',
    value: process.env.NEXT_PUBLIC_FIXER_MOCK === '1' ? 'SAMEORIGIN' : 'DENY',
  },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // camera=(self): quien llega a la casa escanea con la cámara trasera el QR de llegada que le
  // muestra el cliente (`/proveedor/servicio/[id]`). Solo este sitio la usa; ningún iframe ni
  // sitio de terceros. Si se bloquea, la pantalla pasa al código de 4 dígitos.
  // geolocation=(self): al marcar "Llegué" se mide la distancia a la casa, el cliente puede fijar
  // su casa con "Usar mi ubicación" y, con "Voy en camino", el personal comparte su última ubicación
  // hasta llegar (no se guarda el recorrido). Sin permiso, todo funciona con menos detalle.
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
]

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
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
