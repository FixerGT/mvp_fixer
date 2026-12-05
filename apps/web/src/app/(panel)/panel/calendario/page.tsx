import type { Metadata } from 'next'
import { CalendarioDespachoVista } from '@/features/operacion/components/calendario-despacho'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

export const metadata: Metadata = { title: 'Calendario' }

export default function PaginaCalendario() {
  return (
    <ConPanel>
      <CalendarioDespachoVista />
    </ConPanel>
  )
}
