import type { Metadata } from 'next'
import { MisSolicitudes } from '@/features/cuenta/components/mis-solicitudes'

export const metadata: Metadata = { title: 'Mis solicitudes' }

export default function PaginaMisSolicitudes() {
  return <MisSolicitudes />
}
