import type { Metadata } from 'next'
import { ListaClientes } from '@/features/operacion/components/lista-clientes'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

export const metadata: Metadata = { title: 'Clientes' }

export default function PaginaClientes() {
  return (
    <ConPanel>
      <ListaClientes />
    </ConPanel>
  )
}
