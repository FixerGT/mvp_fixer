import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { RecorridoDemo } from '@/features/demo/components/recorrido'
import { modoPrueba } from '@/shared/lib/rutas'

export const metadata: Metadata = {
  title: { absolute: 'Así funciona Fixer' },
  description: 'El servicio de punta a punta, visto por el cliente, nuestro equipo y el personal.',
}

export default function PaginaDemo() {
  // El recorrido guiado queda para grabarlo. Quien prueba entra por las puertas de verdad.
  if (!modoPrueba()) redirect('/')
  return <RecorridoDemo />
}
