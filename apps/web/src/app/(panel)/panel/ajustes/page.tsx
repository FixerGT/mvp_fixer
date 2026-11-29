import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { Ajustes } from '@/features/admin/components/ajustes'

export const metadata: Metadata = { title: 'Ajustes' }

export default function PaginaAjustes() {
  return (
    <ConPanel>
      <Ajustes />
    </ConPanel>
  )
}
