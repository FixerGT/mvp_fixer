import type { Metadata } from 'next'
import { ConCuenta } from '@/features/cuenta/components/zona-cliente'
import { MisDirecciones } from '@/features/cuenta/components/mis-direcciones'

export const metadata: Metadata = { title: 'Mis direcciones' }

export default function PaginaMisDirecciones() {
  return (
    <ConCuenta>
      <MisDirecciones />
    </ConCuenta>
  )
}
