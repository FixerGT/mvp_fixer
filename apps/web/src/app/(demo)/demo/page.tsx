import type { Metadata } from 'next'
import { RecorridoDemo } from '@/features/demo/components/recorrido'

export const metadata: Metadata = {
  title: { absolute: 'Así funciona Fixer' },
  description: 'El servicio de punta a punta, visto por el cliente, nuestro equipo y el personal.',
}

export default function PaginaDemo() {
  return <RecorridoDemo />
}
