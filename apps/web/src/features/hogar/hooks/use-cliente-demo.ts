'use client'

import { useCallback, useSyncExternalStore } from 'react'

const CLAVE = 'fixer-cliente-demo-id'

function leer(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(CLAVE)
}

function suscribir(cb: () => void) {
  const handler = () => cb()
  window.addEventListener('storage', handler)
  window.addEventListener('fixer-cliente-cambiado', handler)
  return () => {
    window.removeEventListener('storage', handler)
    window.removeEventListener('fixer-cliente-cambiado', handler)
  }
}

export function useClienteDemoGuardado() {
  return useSyncExternalStore(suscribir, leer, () => null)
}

export function guardarClienteDemo(id: string) {
  localStorage.setItem(CLAVE, id)
  window.dispatchEvent(new Event('fixer-cliente-cambiado'))
}

export function useElegirClienteDemo() {
  return useCallback((id: string) => guardarClienteDemo(id), [])
}