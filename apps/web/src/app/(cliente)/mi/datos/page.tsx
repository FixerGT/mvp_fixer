import type { Metadata } from 'next'
import { ConCuenta } from '@/features/cuenta/components/zona-cliente'
import { MisDatos } from '@/features/cuenta/components/mis-datos'

export const metadata: Metadata = { title: 'Mis datos' }

export default function PaginaMisDatos() {
  return (
    <ConCuenta>
      <MisDatos />
    </ConCuenta>
  )
}
