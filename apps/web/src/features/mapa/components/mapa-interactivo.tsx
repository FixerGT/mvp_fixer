'use client'

import 'maplibre-gl/dist/maplibre-gl.css'
import '../mapa.css'
import { desplazar, redondear } from '@fixer/domain'
import { LngLatBounds, Map as MapaGL, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { capaEdificios3D } from '../model/edificios'
import { estiloMapa } from '../model/estilo'
import type { PropsMapa } from './tipos'

// El worker de MapLibre se sirve como un archivo del bundle (Turbopack lo copia con `new URL`).
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href)

const TEXTOS = {
  'Map.Title': 'Mapa',
  'Marker.Title': 'Marcador',
  'NavigationControl.ZoomIn': 'Acercar',
  'NavigationControl.ZoomOut': 'Alejar',
  'NavigationControl.ResetBearing': 'Arrastra para girar el mapa; toca para volver al norte',
  'AttributionControl.ToggleAttribution': 'Ver créditos del mapa',
  'AttributionControl.MapFeedback': 'Corregir el mapa',
  'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para acercar el mapa',
  'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para acercar el mapa',
  'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa',
}

const ZOOM_CASA = 16
const ZOOM_SIN_PIN = 13
/** Con el teclado, cada flecha mueve el pin 10 m (con Mayús, 50 m). */
const PASO_TECLADO_M = 10

function movimientoReducido(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function elementoCasa(editable: boolean): HTMLElement {
  const el = document.createElement('div')
  el.className = 'fixer-pin-casa'
  el.innerHTML =
    '<svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">' +
    '<path d="M18 43C18 43 34 27.5 34 17A16 16 0 0 0 2 17C2 27.5 18 43 18 43Z" fill="#3b33e6" stroke="#17155e" stroke-width="2"/>' +
    '<path d="M10 18.5 18 11l8 7.5V26h-5.5v-5h-5v5H10z" fill="#fff"/></svg>'
  if (editable) {
    el.tabIndex = 0
    el.setAttribute('role', 'button')
    el.setAttribute('aria-label', 'Pin de tu casa. Muévelo con las flechas del teclado o arrástralo.')
    el.style.cursor = 'grab'
  } else {
    el.setAttribute('role', 'img')
    el.setAttribute('aria-label', 'Casa')
  }
  return el
}

function elementoPersonal(): HTMLElement {
  const el = document.createElement('div')
  el.className = 'fixer-punto-personal'
  el.setAttribute('role', 'img')
  el.setAttribute('aria-label', 'Persona asignada')
  return el
}

/**
 * Mapa con MapLibre. Solo se carga en el navegador (ver `mapa.tsx`).
 * - Se inclina y se gira (botón "Inclinar" y brújula); edificios en 3D donde el estilo los trae.
 * - Con `editable`, el pin se arrastra, se pone tocando el mapa o se mueve con las flechas.
 * - Sin animaciones de vuelo; con movimiento reducido, ninguna animación.
 * Si el teléfono no puede dibujar el mapa, lo dice; la pantalla sigue funcionando sin él.
 */
export default function MapaInteractivo({
  etiqueta,
  casa = null,
  personal = null,
  centro,
  editable = false,
  onCambiarCasa,
  onVista,
  className,
}: PropsMapa) {
  const contenedor = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapaGL | null>(null)
  const pinCasa = useRef<Marker | null>(null)
  const puntoPersonal = useRef<Marker | null>(null)
  const alCambiar = useRef(onCambiarCasa)
  const alVista = useRef(onVista)
  const [falla, setFalla] = useState(false)
  const [inclinado, setInclinado] = useState(false)

  useEffect(() => {
    alCambiar.current = onCambiarCasa
    alVista.current = onVista
  })

  // Crear el mapa una sola vez.
  useEffect(() => {
    const el = contenedor.current
    if (!el) return
    const reducido = movimientoReducido()
    const inicio = casa ?? centro
    let m: MapaGL
    try {
      m = new MapaGL({
        container: el,
        style: estiloMapa(),
        center: [inicio.lng, inicio.lat],
        zoom: casa ? ZOOM_CASA : ZOOM_SIN_PIN,
        maxPitch: 70,
        attributionControl: { compact: false },
        cooperativeGestures: !editable,
        fadeDuration: reducido ? 0 : 300,
        locale: TEXTOS,
      })
    } catch {
      // Sin WebGL no hay mapa: se avisa en el siguiente ciclo.
      queueMicrotask(() => setFalla(true))
      return
    }
    mapa.current = m
    m.addControl(new NavigationControl({ visualizePitch: true, showCompass: true }), 'top-right')
    m.getCanvas().setAttribute('aria-label', etiqueta)
    m.on('load', () => {
      const capa = capaEdificios3D(m.getStyle() as never)
      if (capa) m.addLayer(capa as never)
      const c = m.getCenter()
      alVista.current?.(redondear({ lat: c.lat, lng: c.lng }))
    })
    m.on('moveend', () => {
      const c = m.getCenter()
      alVista.current?.(redondear({ lat: c.lat, lng: c.lng }))
    })
    if (editable) {
      m.on('click', (e) => alCambiar.current?.(redondear({ lat: e.lngLat.lat, lng: e.lngLat.lng })))
    }
    // Si se pierde el dibujo (WebGL), se avisa en vez de dejar un cuadro vacío.
    m.on('webglcontextlost', () => setFalla(true))
    return () => {
      m.remove()
      mapa.current = null
      pinCasa.current = null
      puntoPersonal.current = null
    }
    // El mapa se crea una vez; los cambios de pin y punto se aplican abajo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Pin de la casa.
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    if (!casa) {
      pinCasa.current?.remove()
      pinCasa.current = null
      return
    }
    if (!pinCasa.current) {
      const el = elementoCasa(editable)
      const marker = new Marker({ element: el, anchor: 'bottom', draggable: editable })
      if (editable) {
        marker.on('dragend', () => {
          const p = marker.getLngLat()
          alCambiar.current?.(redondear({ lat: p.lat, lng: p.lng }))
        })
        el.addEventListener('keydown', (ev) => {
          const paso = ev.shiftKey ? PASO_TECLADO_M * 5 : PASO_TECLADO_M
          const mov: Record<string, [number, number]> = {
            ArrowUp: [paso, 0],
            ArrowDown: [-paso, 0],
            ArrowRight: [0, paso],
            ArrowLeft: [0, -paso],
          }
          const d = mov[ev.key]
          if (!d) return
          ev.preventDefault()
          ev.stopPropagation()
          const p = marker.getLngLat()
          alCambiar.current?.(desplazar({ lat: p.lat, lng: p.lng }, d[0], d[1]))
        })
        // Tocar el pin no debe contar como tocar el mapa.
        el.addEventListener('click', (ev) => ev.stopPropagation())
      }
      pinCasa.current = marker.setLngLat([casa.lng, casa.lat]).addTo(m)
    } else {
      pinCasa.current.setLngLat([casa.lng, casa.lat])
    }
    // Que el pin quede a la vista si salió del mapa.
    if (!m.getBounds().contains([casa.lng, casa.lat])) {
      m.jumpTo({ center: [casa.lng, casa.lat], zoom: Math.max(m.getZoom(), ZOOM_CASA) })
    }
    // Por valor: una lectura nueva con el mismo punto no mueve el mapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casa?.lat, casa?.lng, editable])

  // Punto de la persona asignada; con casa y punto, se encuadran los dos.
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    if (!personal) {
      puntoPersonal.current?.remove()
      puntoPersonal.current = null
      return
    }
    if (!puntoPersonal.current) {
      puntoPersonal.current = new Marker({ element: elementoPersonal() }).setLngLat([personal.lng, personal.lat]).addTo(m)
    } else {
      puntoPersonal.current.setLngLat([personal.lng, personal.lat])
    }
    const objetivo = casa
      ? new LngLatBounds([casa.lng, casa.lat], [casa.lng, casa.lat]).extend([personal.lng, personal.lat])
      : null
    if (objetivo) {
      m.fitBounds(objetivo, { padding: 56, maxZoom: ZOOM_CASA, animate: !movimientoReducido() })
    } else {
      m.jumpTo({ center: [personal.lng, personal.lat] })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personal?.lat, personal?.lng, casa?.lat, casa?.lng])

  function inclinar() {
    const m = mapa.current
    if (!m) return
    const opciones = inclinado ? { pitch: 0, bearing: 0 } : { pitch: 60, bearing: -20 }
    if (movimientoReducido()) m.jumpTo(opciones)
    else m.easeTo({ ...opciones, duration: 600 })
    setInclinado(!inclinado)
  }

  if (falla) {
    return (
      <p className={`rounded-card border border-line bg-soft p-4 text-[15px] text-mut ${className ?? ''}`}>
        No pudimos mostrar el mapa en este teléfono.
      </p>
    )
  }

  return (
    <div className={`relative overflow-hidden rounded-card border border-line ${className ?? ''}`}>
      <div ref={contenedor} className="h-full w-full" role="region" aria-label={etiqueta} />
      <button
        type="button"
        onClick={inclinar}
        aria-pressed={inclinado}
        className="absolute bottom-8 left-2 z-10 min-h-11 rounded-full border border-line bg-white px-4 text-[13px] font-semibold text-ink shadow-sm focus-visible:outline-3 focus-visible:outline-coral"
      >
        {inclinado ? 'Vista desde arriba' : 'Inclinar'}
      </button>
    </div>
  )
}
