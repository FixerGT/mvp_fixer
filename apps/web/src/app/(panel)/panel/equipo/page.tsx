import type { Metadata } from 'next'
import { AgendaEquipo } from '@/features/equipo/components/agenda-equipo'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

export const metadata: Metadata = { title: 'Agenda' }

export default function PaginaEquipo() {
  return (
    <ConPanel>
      <AgendaEquipo />
    </ConPanel>
  )
}
