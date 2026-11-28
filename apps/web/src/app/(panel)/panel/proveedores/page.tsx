import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { Proveedores } from '@/features/admin/components/proveedores'

export const metadata: Metadata = { title: 'Proveedores' }

export default function PaginaProveedores() {
  return (
    <ConPanel>
      <Proveedores />
    </ConPanel>
  )
}
