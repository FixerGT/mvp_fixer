import type { Metadata } from 'next'
import { Reportes } from '@/features/operacion/components/reportes'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

export const metadata: Metadata = { title: 'Reportes' }

export default function PaginaReportes() {
  return (
    <ConPanel>
      <Reportes />
    </ConPanel>
  )
}
