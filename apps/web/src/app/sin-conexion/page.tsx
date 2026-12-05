import type { Metadata } from 'next'
import { SinConexion } from '@/features/pwa/components/sin-conexion'

export const metadata: Metadata = {
  title: 'Sin conexión',
  robots: { index: false, follow: false },
}

export default function PaginaSinConexion() {
  return <SinConexion />
}
