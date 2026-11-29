import type { Metadata } from 'next'
import { MisDatos } from '@/features/cuenta/components/mis-datos'

export const metadata: Metadata = { title: 'Mis datos' }

export default function PaginaMisDatos() {
  return <MisDatos />
}
