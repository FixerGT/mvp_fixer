'use client'

import { useEffect, useRef } from 'react'
import { teclaDeAtajo } from '../model/atajos'

/**
 * Escucha atajos de una letra en escritorio. `manejadores` va de la tecla normalizada
 * («a», «?», «ArrowDown») a la acción. No hace nada en pantallas táctiles ni mientras se escribe.
 */
export function useAtajos(manejadores: Record<string, () => void>, activo = true) {
  const ref = useRef(manejadores)
  useEffect(() => {
    ref.current = manejadores
  })
  useEffect(() => {
    if (!activo) return
    const escritorio = window.matchMedia('(min-width: 1024px) and (pointer: fine)')
    function alPulsar(e: KeyboardEvent) {
      if (!escritorio.matches || e.defaultPrevented) return
      const foco = document.activeElement as HTMLElement | null
      const tecla = teclaDeAtajo({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        etiqueta: foco?.tagName ?? null,
        editable: foco?.isContentEditable ?? false,
        dialogoAbierto: document.querySelector('dialog[open]') !== null,
      })
      const accion = tecla ? ref.current[tecla] : undefined
      if (!accion) return
      e.preventDefault()
      accion()
    }
    window.addEventListener('keydown', alPulsar)
    return () => window.removeEventListener('keydown', alPulsar)
  }, [activo])
}

/**
 * Activa el control visible que anuncia ese atajo (`aria-keyshortcuts`). Así el atajo hace
 * exactamente lo que haría el clic, con las mismas reglas, y no existe si el botón no está.
 */
export function clicAtajo(tecla: string): boolean {
  const el = document.querySelector<HTMLElement>(`[aria-keyshortcuts="${tecla.toUpperCase()}"]`)
  if (!el || el.matches(':disabled, [aria-disabled="true"]')) return false
  el.click()
  return true
}
