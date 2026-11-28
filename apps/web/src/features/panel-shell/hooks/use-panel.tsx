'use client'

import type { Actor, ServicioCatalogo, UsuarioInterno } from '@fixer/domain'
import { SERVICIOS_INICIALES } from '@fixer/domain'
import { createContext, useContext, useSyncExternalStore } from 'react'
import { useConsulta } from '@/shared/lib/repositorio'

const CLAVE = 'fixer-panel-usuario'
const EVENTO = 'fixer-panel-usuario'
let respaldo: string | null = null

function leerGuardado(): string | null {
  try {
    return window.localStorage.getItem(CLAVE) ?? respaldo
  } catch {
    return respaldo
  }
}

function suscribirGuardado(cb: () => void) {
  const h = (e: Event) => {
    if (e.type === EVENTO || (e as StorageEvent).key === CLAVE) cb()
  }
  window.addEventListener('storage', h)
  window.addEventListener(EVENTO, h)
  return () => {
    window.removeEventListener('storage', h)
    window.removeEventListener(EVENTO, h)
  }
}

/** Id del usuario con el que se entró, guardado en este navegador. */
export function useUsuarioGuardado(): string | null {
  return useSyncExternalStore(suscribirGuardado, leerGuardado, () => null)
}

export function guardarUsuarioActivo(id: string) {
  respaldo = id
  try {
    window.localStorage.setItem(CLAVE, id)
  } catch {
    /* sin almacenamiento: queda en memoria */
  }
  window.dispatchEvent(new Event(EVENTO))
}

export interface ContextoPanel {
  actor: Actor
  esAdmin: boolean
  usuarios: UsuarioInterno[]
}

export const PanelContexto = createContext<ContextoPanel | null>(null)

/** Quién está usando el panel. Solo se usa dentro de <PanelShell>. */
export function usePanel(): ContextoPanel {
  const c = useContext(PanelContexto)
  if (!c) throw new Error('usePanel se usa dentro de <PanelShell>')
  return c
}

/** Catálogo de servicios vigente (el admin puede cambiar nombres). */
export function useServicios(): ServicioCatalogo[] {
  return useConsulta('servicios', (r) => r.listarServicios()) ?? SERVICIOS_INICIALES
}

export function nombreServicio(id: string, servicios: readonly ServicioCatalogo[]): string {
  return servicios.find((s) => s.id === id)?.nombre ?? id
}
