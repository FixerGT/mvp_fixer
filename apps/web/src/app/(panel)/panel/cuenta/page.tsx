import type { Metadata } from 'next'
import { DatosEquipo } from '@/features/cuenta/components/datos-equipo'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

export const metadata: Metadata = { title: 'Mis datos' }

export default function PaginaCuentaEquipo() {
  return (
    <ConPanel>
      <DatosEquipo />
    </ConPanel>
  )
}