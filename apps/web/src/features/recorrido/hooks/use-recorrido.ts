'use client'

import { useCallback, useEffect } from 'react'
import { PASOS_RECORRIDO } from '../content/pasos'
import '../styles/recorrido.css'

const CLAVE = 'fixer-recorrido-visto'

export function marcarRecorridoVisto() {
  localStorage.setItem(CLAVE, '1')
}

export function recorridoYaVisto() {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(CLAVE) === '1'
}

export function lanzarRecorrido() {
  void import('driver.js').then(({ driver }) => {
    const d = driver({
      showProgress: true,
      progressText: '{{current}} de {{total}}',
      nextBtnText: 'Siguiente',
      prevBtnText: 'Atrás',
      doneBtnText: 'Listo',
      steps: PASOS_RECORRIDO.map((p) => ({
        element: p.elemento,
        popover: { title: p.titulo, description: p.descripcion, side: 'bottom', align: 'start' },
      })),
      onDestroyed: () => marcarRecorridoVisto(),
    })
    d.drive()
  })
}

/** Primera visita al panel: lanza el recorrido una vez. */
export function useRecorridoInicial(habilitado: boolean) {
  const iniciar = useCallback(() => {
    if (!habilitado || recorridoYaVisto()) return
    requestAnimationFrame(() => lanzarRecorrido())
  }, [habilitado])

  useEffect(() => {
    iniciar()
  }, [iniciar])
}