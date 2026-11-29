import type { Metadata } from 'next'
import { MisDatos } from '@/features/cuenta/components/mis-datos'

export const metadata: Metadata = {
  title: 'Mis datos',
  description: 'Qué datos guarda Fixer, para qué, quién los ve y por cuánto tiempo.',
}

export default function PaginaMisDatos() {
  return <MisDatos />
}
