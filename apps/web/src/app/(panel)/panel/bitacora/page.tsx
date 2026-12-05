import type { Metadata } from 'next'
import { BandejaAvisos } from '@/features/bandeja-avisos/components/bandeja-avisos'
import { TablaBitacora } from '@/features/bitacora/components/tabla-bitacora'

export const metadata: Metadata = { title: 'Bitácora' }

export default function PaginaBitacora() {
  return (
    <>
      <TablaBitacora />
      <BandejaAvisos />
    </>
  )
}
