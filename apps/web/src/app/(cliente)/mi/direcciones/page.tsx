import type { Metadata } from 'next'
import { MisDirecciones } from '@/features/cuenta/components/mis-direcciones'

export const metadata: Metadata = { title: 'Mis direcciones' }

export default function PaginaMisDirecciones() {
  return <MisDirecciones />
}
