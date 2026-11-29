'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect } from 'react'
import { PASOS_RECORRIDO, type PasoRecorrido } from '../content/pasos'
import '../styles/recorrido.css'

const CLAVE = 'fixer-recorrido-visto'

export function marcarRecorridoVisto() {
  localStorage.setItem(CLAVE, '1')
}

export function recorridoYaVisto() {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(CLAVE) === '1'
}

function esperarAncla(selector: string, ms = 4000): Promise<Element | null> {
  const existente = document.querySelector(selector)
  if (existente) return Promise.resolve(existente)

  return new Promise((resolve) => {
  const inicio = Date.now()
    const id = window.setInterval(() => {
      const el = document.querySelector(selector)
      if (el) {
        window.clearInterval(id)
        resolve(el)
      } else if (Date.now() - inicio > ms) {
        window.clearInterval(id)
        resolve(null)
      }
    }, 80)
  })
}

function pasoDriver(paso: PasoRecorrido, indice: number, total: number): Promise<void> {
  return new Promise((resolve) => {
    void import('driver.js').then(({ driver }) => {
      const d = driver({
        showProgress: true,
        progressText: '{{current}} de {{total}}',
        nextBtnText: 'Siguiente',
        prevBtnText: 'Atrás',
        doneBtnText: indice === total - 1 ? 'Listo' : 'Siguiente',
        steps: [
          {
            element: paso.elemento,
            popover: { title: paso.titulo, description: paso.descripcion, side: 'bottom', align: 'start' },
          },
        ],
        onDestroyed: () => resolve(),
      })
      d.drive()
    })
  })
}

export async function ejecutarPasos(
  pasos: PasoRecorrido[],
  navegar: (ruta: string) => void,
  rutaActual: string,
) {
  let ruta = rutaActual
  for (let i = 0; i < pasos.length; i++) {
    const paso = pasos[i]!
    if (paso.ruta && paso.ruta !== ruta) {
      navegar(paso.ruta)
      ruta = paso.ruta
      await new Promise((r) => requestAnimationFrame(() => r(null)))
    }
    const el = await esperarAncla(paso.elemento)
    if (!el) continue
    await pasoDriver(paso, i, pasos.length)
  }
  marcarRecorridoVisto()
}

export function lanzarRecorrido(navegar?: (ruta: string) => void, rutaActual = '/panel') {
  const ir = navegar ?? (() => {})
  void ejecutarPasos(PASOS_RECORRIDO, ir, rutaActual)
}

/** Primera visita al panel: lanza el recorrido una vez. */
export function useRecorridoInicial(habilitado: boolean) {
  const router = useRouter()
  const iniciar = useCallback(() => {
    if (!habilitado || recorridoYaVisto()) return
    requestAnimationFrame(() =>
      lanzarRecorrido(
        (ruta) => router.push(ruta),
        typeof window !== 'undefined' ? window.location.pathname : '/panel',
      ),
    )
  }, [habilitado, router])

  useEffect(() => {
    iniciar()
  }, [iniciar])
}