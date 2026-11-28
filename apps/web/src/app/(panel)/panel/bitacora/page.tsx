import type { Metadata } from 'next'
import { TablaBitacora } from '@/features/bitacora/components/tabla-bitacora'

export const metadata: Metadata = { title: 'Bitácora' }

export default function PaginaBitacora() {
  return <TablaBitacora />
}
