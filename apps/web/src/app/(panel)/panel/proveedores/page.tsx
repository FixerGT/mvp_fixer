import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { Proveedores } from '@/features/admin/components/proveedores'

export const metadata: Metadata = { title: 'Proveedores' }

export default function PaginaProveedores() {
  return (
    <ConPanel>
      <div className="h-full min-h-0">
        <Proveedores />
      </div>
    </ConPanel>
  )
}
