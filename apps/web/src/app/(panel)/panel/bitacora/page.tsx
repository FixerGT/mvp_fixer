import type { Metadata } from 'next'
import { BandejaAvisos } from '@/features/bandeja-avisos/components/bandeja-avisos'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { TablaBitacora } from '@/features/bitacora/components/tabla-bitacora'

export const metadata: Metadata = { title: 'Bitácora' }

export default function PaginaBitacora() {
  return (
    <ConPanel>
      <TablaBitacora />
      <BandejaAvisos />
    </ConPanel>
  )
}
