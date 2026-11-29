'use client'

import { useCallback, useEffect } from 'react'
import { PASOS_RECORRIDO, pasosRecorridoInicial, type PasoRecorrido } from '../content/pasos'
import '../styles/recorrido.css'

const CLAVE = 'fixer-recorrido-visto'

export function marcarRecorridoVisto() {
  localStorage.setItem(CLAVE, '1')
}

export function recorridoYaVisto() {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(CLAVE) === '1'
}

function esperarAncla(selector: string, ms = 4500): Promise<Element | null> {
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

async function irSiHaceFalta(
  paso: PasoRecorrido,
  ruta: string,
  navegar: ((ruta: string) => void) | undefined,
  permitirNavegacion: boolean,
): Promise<string> {
  if (!permitirNavegacion || !paso.ruta || paso.ruta === ruta) return ruta
  navegar?.(paso.ruta)
  const destino = paso.ruta
  await esperarAncla(paso.elemento)
  await new Promise<void>((r) => requestAnimationFrame(() => r()))
  return destino
}

function pasosDisponibles(pasos: PasoRecorrido[]): Promise<PasoRecorrido[]> {
  return pasos.reduce<Promise<PasoRecorrido[]>>(async (accP, paso) => {
    const acc = await accP
    const el = await esperarAncla(paso.elemento, 2500)
    if (el) acc.push(paso)
    return acc
  }, Promise.resolve([]))
}

function iniciarDriver(pasos: PasoRecorrido[], navegar?: (ruta: string) => void, permitirNavegacion = true) {
  let ruta =
    typeof window !== 'undefined' ? window.location.pathname : '/panel'

  void import('driver.js').then(({ driver }) => {
    const d = driver({
      showProgress: true,
      progressText: '{{current}} de {{total}}',
      nextBtnText: 'Siguiente',
      prevBtnText: 'Atrás',
      doneBtnText: 'Listo',
      waitForElement: 4500,
      skipMissingElement: false,
      smoothScroll: true,
      stagePadding: 8,
      stageRadius: 12,
      popoverClass: 'fixer-recorrido',
      steps: pasos.map((paso) => ({
        element: paso.elemento,
        popover: {
          title: paso.titulo,
          description: paso.descripcion,
          side: 'bottom' as const,
          align: 'start' as const,
        },
      })),
      onNextClick: (_el, _step, opts) => {
        void saltar((opts.index ?? 0) + 1, 1)
      },
      onPrevClick: (_el, _step, opts) => {
        void saltar((opts.index ?? 0) - 1, -1)
      },
      onDestroyed: () => marcarRecorridoVisto(),
    })

    /** Va al siguiente paso (o anterior) cuya ancla exista, navegando de página si hace falta. */
    async function saltar(desde: number, dir: 1 | -1) {
      for (let i = desde; i >= 0 && i < pasos.length; i += dir) {
        const paso = pasos[i]
        if (!paso) break
        if (permitirNavegacion && paso.ruta && paso.ruta !== ruta) {
          ruta = await irSiHaceFalta(paso, ruta, navegar, true)
        }
        const el = await esperarAncla(paso.elemento, 3000)
        if (el) {
          d.moveTo(i)
          return
        }
      }
      if (dir === 1) d.destroy()
    }

    d.drive()
  })
}

export async function ejecutarPasos(
  pasos: PasoRecorrido[],
  navegar?: (ruta: string) => void,
  permitirNavegacion = true,
) {
  const listos = permitirNavegacion ? pasos : await pasosDisponibles(pasos)
  if (listos.length === 0) {
    marcarRecorridoVisto()
    return
  }
  iniciarDriver(listos, navegar, permitirNavegacion)
}

export function lanzarRecorrido(navegar?: (ruta: string) => void, _rutaActual?: string) {
  void _rutaActual
  void ejecutarPasos(PASOS_RECORRIDO, navegar, true)
}

/** Primera visita al panel: lanza el recorrido una vez. */
export function useRecorridoInicial(habilitado: boolean) {
  const iniciar = useCallback(() => {
    if (!habilitado || recorridoYaVisto()) return
    const ruta = typeof window !== 'undefined' ? window.location.pathname : '/panel'
    requestAnimationFrame(() => {
      void ejecutarPasos(pasosRecorridoInicial(ruta), undefined, false)
    })
  }, [habilitado])

  useEffect(() => {
    iniciar()
  }, [iniciar])
}