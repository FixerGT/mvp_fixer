'use client'

import type { Actor, ServicioCatalogo, UsuarioInterno } from '@fixer/domain'
import { SERVICIOS_INICIALES } from '@fixer/domain'
import { createContext, useContext } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta } from '@/shared/lib/repositorio'
import { elegirActor } from '../model/actor'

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

/** Resuelve el actor del panel a partir de la sesión de equipo. */
export function useActorPanel(usuarios: UsuarioInterno[] | undefined): ContextoPanel | null {
  const sesion = useSesion()
  if (!usuarios || sesion?.tipo !== 'equipo') return null
  const actor = elegirActor(usuarios, sesion.id)
  return actor ? { actor, esAdmin: actor.tipo === 'admin', usuarios } : null
}