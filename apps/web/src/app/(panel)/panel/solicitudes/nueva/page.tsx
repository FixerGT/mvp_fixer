import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { VistaNuevaSolicitud } from '@/features/solicitud-equipo/components/vista-nueva-solicitud'

export const metadata: Metadata = { title: 'Nueva solicitud' }

export default function PaginaNuevaSolicitud() {
  return (
    <ConPanel>
      <VistaNuevaSolicitud />
    </ConPanel>
  )
}
