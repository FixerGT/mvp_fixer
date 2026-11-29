import type { Metadata } from 'next'
import { ConCuenta } from '@/features/cuenta/components/zona-cliente'
import { MisSolicitudes } from '@/features/cuenta/components/mis-solicitudes'

export const metadata: Metadata = { title: 'Mis solicitudes' }

export default function PaginaMisSolicitudes() {
  return (
    <ConCuenta>
      <MisSolicitudes />
    </ConCuenta>
  )
}
