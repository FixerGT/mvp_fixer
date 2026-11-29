'use client'

import { enlaceWhatsApp, type Solicitud } from '@fixer/domain'
import { IconoWhatsApp } from '@/features/panel-shell/components/iconos'
import { claseBotonPanel } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { mensajeWhatsApp } from '../plantillas'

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
  const origen = typeof window !== 'undefined' ? window.location.origin : ''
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
