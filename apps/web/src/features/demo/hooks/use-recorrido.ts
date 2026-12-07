'use client'

import { useCallback, useEffect, useState } from 'react'
import { GUION, indiceValido } from '../model/guion'

// Sin el prefijo `fixer-`: así no se borra al cambiar de cuenta.
const CLAVE_PASO = 'fx-demo-escena'

function leerPaso(): number {
  try {
    return indiceValido(localStorage.getItem(CLAVE_PASO))
  } catch {
    return 0
  }
}

/** Vuelve a la primera escena la próxima vez que se arme el recorrido. */
export function olvidarEscena() {
  try {
    localStorage.removeItem(CLAVE_PASO)
  } catch {
    /* nada */
  }
}

/** Deja guardada la escena que el recorrido leerá al armarse. */
export function recordarEscena(indice: number) {
  try {
    localStorage.setItem(CLAVE_PASO, String(indiceValido(indice)))
  } catch {
    /* nada */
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
 * Escena actual del recorrido. Se recuerda en este navegador (solo por comodidad)
 * y, si `teclado` está activo, se cambia con las flechas ← y →.
 * Solo se usa en el navegador: lee localStorage al empezar.
 */
export function useRecorrido(teclado = true) {
  const [indice, setIndice] = useState(leerPaso)

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_PASO, String(indice))
    } catch {
      /* sin almacenamiento: la escena dura lo que la pestaña */
    }
  }, [indice])

  const ir = useCallback((i: number) => setIndice(indiceValido(i)), [])
  const avanzar = useCallback(() => setIndice((i) => Math.min(i + 1, GUION.length - 1)), [])
  const retroceder = useCallback(() => setIndice((i) => Math.max(i - 1, 0)), [])

  useEffect(() => {
    if (!teclado) return
    function alPresionar(e: KeyboardEvent) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (teclaOcupada(e)) return
      e.preventDefault()
      if (e.key === 'ArrowRight') avanzar()
      else retroceder()
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [avanzar, retroceder, teclado])

  return {
    indice,
    escena: GUION[indice]!,
    total: GUION.length,
    esPrimero: indice === 0,
    esUltimo: indice === GUION.length - 1,
    ir,
    avanzar,
    retroceder,
  }
}
