/*
 * Service worker de Fixer. Mínimo y seguro:
 *  - Guarda solo lo que no tiene datos de nadie: la pantalla «Sin conexión», sus archivos, los
 *    íconos y los archivos estáticos con hash de Next (`/_next/static/…`).
 *  - Las pantallas (navegación) van siempre a la red. Si no hay red, se muestra «Sin conexión».
 *    Las respuestas de las pantallas no se guardan: podrían llevar datos de una persona.
 *  - Nunca toca `/api/`, ni pedidos que no sean GET, ni otros dominios.
 *  - Avisos (push): listo para mostrarlos; todavía no se pide permiso ni se envía nada.
 *    Falta: claves VAPID y un backend que guarde suscripciones y envíe los avisos.
 *
 * Se registra solo en producción (`features/pwa/components/registrar-service-worker.tsx`).
 * Al cambiar este archivo, sube VERSION para limpiar lo guardado antes.
 */
const VERSION = 'fixer-v1'
const SIN_CONEXION = '/sin-conexion'
const PRECACHE = [
  SIN_CONEXION,
  '/icon.svg',
  '/apple-touch-icon.png',
  '/iconos/icono-192.png',
  '/iconos/icono-512.png',
  '/iconos/icono-maskable-512.png',
]

/** Archivos que nunca cambian de contenido (llevan hash) o que son de la marca. */
function esEstatico(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/iconos/') ||
    url.pathname === '/icon.svg' ||
    url.pathname === '/apple-touch-icon.png'
  )
}

/** Archivos de Next que usa la pantalla «Sin conexión» (CSS, JS y letras). */
function archivosDe(html) {
  const encontrados = html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []
  return [...new Set(encontrados)]
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION)
      await cache.addAll(PRECACHE)
      const pagina = await cache.match(SIN_CONEXION)
      if (pagina) {
        const archivos = archivosDe(await pagina.clone().text())
        // Si uno falla, la pantalla igual se ve (sin estilos); no se detiene la instalación.
        await Promise.allSettled(archivos.map((a) => cache.add(a)))
      }
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const nombres = await caches.keys()
      await Promise.all(nombres.filter((n) => n !== VERSION).map((n) => caches.delete(n)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    // Red primero; sin red, «Sin conexión». No se guarda la respuesta.
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(SIN_CONEXION)) || Response.error()),
    )
    return
  }

  if (esEstatico(url)) {
    event.respondWith(
      (async () => {
        const guardada = await caches.match(request)
        if (guardada) return guardada
        const respuesta = await fetch(request)
        if (respuesta.ok && respuesta.type === 'basic') {
          const cache = await caches.open(VERSION)
          await cache.put(request, respuesta.clone())
        }
        return respuesta
      })(),
    )
  }
  // Lo demás (datos de pantallas, manifest, imágenes subidas) va directo a la red.
})

/** Solo rutas de este sitio. Espejo de `rutaDeAviso` en `features/pwa/model/abrir.ts`. */
function rutaSegura(url) {
  if (typeof url !== 'string' || !url) return '/abrir'
  try {
    const u = new URL(url, self.location.origin)
    return u.origin === self.location.origin ? u.pathname + u.search : '/abrir'
  } catch {
    return '/abrir'
  }
}

/*
 * Aviso que llegará del backend (fase 3). Formato esperado, sin datos personales:
 *   { "titulo": "Tu limpieza", "cuerpo": "Rosa va en camino.", "url": "/mi-hogar/servicios/…", "etiqueta": "…" }
 */
self.addEventListener('push', (event) => {
  let datos = {}
  try {
    datos = event.data ? event.data.json() : {}
  } catch {
    datos = { cuerpo: event.data ? event.data.text() : '' }
  }
  const titulo = typeof datos.titulo === 'string' && datos.titulo ? datos.titulo : 'Fixer'
  const opciones = {
    body: typeof datos.cuerpo === 'string' ? datos.cuerpo : '',
    icon: '/iconos/icono-192.png',
    badge: '/iconos/icono-192.png',
    lang: 'es-GT',
    tag: typeof datos.etiqueta === 'string' ? datos.etiqueta : undefined,
    data: { url: rutaSegura(datos.url) },
  }
  event.waitUntil(self.registration.showNotification(titulo, opciones))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const destino = rutaSegura(event.notification.data && event.notification.data.url)
  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const v of ventanas) {
        if (new URL(v.url).pathname === destino.split('?')[0] && 'focus' in v) return v.focus()
      }
      const abierta = ventanas.find((v) => 'navigate' in v)
      if (abierta) {
        const v = await abierta.navigate(destino)
        return v ? v.focus() : undefined
      }
      return self.clients.openWindow(destino)
    })(),
  )
})
