'use client'

import { useCallback, useEffect, useState } from 'react'
import { GUION, indiceValido } from '../model/guion'

const CLAVE_PASO = 'fixer-demo-paso'

function leerPaso(): number {
  try {
    return indiceValido(localStorage.getItem(CLAVE_PASO))
  } catch {
    return 0
  }
}

/** ¿La tecla viene de un lugar donde las flechas ya hacen otra cosa? */
function teclaOcupada(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return true
  if (document.querySelector('dialog[open]')) return true
  const t = e.target
  return t instanceof Element && !!t.closest('input, textarea, select, [contenteditable="true"]')
}

/**
 * Paso actual del recorrido. Se recuerda en este navegador (solo por comodidad)
 * y se cambia con las flechas ← y → del teclado.
 * Solo se usa en el navegador: lee localStorage al empezar.
 */
export function useRecorrido() {
  const [indice, setIndice] = useState(leerPaso)

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_PASO, String(indice))
    } catch {
      /* sin almacenamiento: el paso dura lo que la pestaña */
    }
  }, [indice])

  const ir = useCallback((i: number) => setIndice(indiceValido(i)), [])
  const avanzar = useCallback(() => setIndice((i) => Math.min(i + 1, GUION.length - 1)), [])
  const retroceder = useCallback(() => setIndice((i) => Math.max(i - 1, 0)), [])

  useEffect(() => {
    function alPresionar(e: KeyboardEvent) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (teclaOcupada(e)) return
      e.preventDefault()
      if (e.key === 'ArrowRight') avanzar()
      else retroceder()
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [avanzar, retroceder])

  return {
    indice,
    paso: GUION[indice]!,
    total: GUION.length,
    esPrimero: indice === 0,
    esUltimo: indice === GUION.length - 1,
    ir,
    avanzar,
    retroceder,
  }
}
