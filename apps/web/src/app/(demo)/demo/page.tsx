import type { Metadata } from 'next'
import { PuertaDemo } from '@/features/demo/components/puerta-demo'

export const metadata: Metadata = {
  title: { absolute: 'Así funciona Fixer' },
  description: 'El servicio de punta a punta, visto por el cliente, nuestro equipo y el personal.',
  robots: { index: false, follow: false },
}

export default function PaginaDemo() {
  return <PuertaDemo />
}
