'use client'

import type { Solicitud } from '@fixer/domain'
import { Seccion } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConversacion } from '../hooks/use-chat'
import { Conversacion } from './conversacion'

/**
 * Mensajes del servicio en el detalle del panel. El equipo lee todo (también con el chat
 * cerrado, como evidencia de un reclamo) y escribe como «Equipo Fixer» mientras esté abierto.
 */
export function ChatPanel({ s }: { s: Solicitud }) {
  const { actor } = usePanel()
  const r = useConversacion(s.id, actor)
  if (!r?.ok) return null
  const c = r.valor
  // Solo desde la asignación: antes no hay con quién hablar.
  if (!c.situacion.abiertoEn) return null

  return (
    <Seccion id="mensajes" titulo="Mensajes">
      <Conversacion conversacion={c} actor={actor} compacta />
    </Seccion>
  )
}
