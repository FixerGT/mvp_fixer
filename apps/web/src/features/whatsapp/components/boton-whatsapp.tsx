'use client'

import { enlaceWhatsApp, type Solicitud } from '@fixer/domain'
import { useSyncExternalStore } from 'react'
import { IconoWhatsApp } from '@/features/panel-shell/components/iconos'
import { claseBotonPanel } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { mensajeWhatsApp } from '../plantillas'

const sinSuscripcion = () => () => {}

/**
 * Dirección de este sitio para los enlaces del mensaje. En el servidor y al hidratar es '' (igual
 * en los dos lados, sin diferencias en `href`); ya en el navegador, la real.
 */
function useOrigen(): string {
  return useSyncExternalStore(
    sinSuscripcion,
    () => window.location.origin,
    () => '',
  )
}

/** Abre WhatsApp con un mensaje listo según el estado. El equipo lo revisa antes de enviarlo. */
export function BotonWhatsApp({
  s,
  proveedor,
  principal,
}: {
  s: Solicitud
  proveedor: string | null
  principal: boolean
}) {
  const { actor } = usePanel()
  const origen = useOrigen()
  const mensaje = mensajeWhatsApp(s, { origen, agente: actor.nombre, proveedor })
  return (
    <a
      href={enlaceWhatsApp(s.cliente?.telefono ?? '', mensaje)}
      target="_blank"
      rel="noopener noreferrer"
      title={mensaje}
      className={claseBotonPanel(principal ? 'principal' : 'secundario')}
    >
      <IconoWhatsApp className={principal ? '' : 'text-ok'} />
      WhatsApp
      <span className="sr-only"> (abre en otra pestaña con un mensaje listo)</span>
    </a>
  )
}
