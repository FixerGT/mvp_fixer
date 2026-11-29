import type { Metadata } from 'next'
import { MarcoIngresar } from '@/features/acceso/components/marco-ingresar'
import { VistaIngresar } from '@/features/acceso/components/vista-ingresar'

export const metadata: Metadata = {
  title: 'Ingresar',
  description: 'Inicia sesión o crea tu cuenta de cliente en Fixer.',
}

export default function PaginaIngresar() {
  return (
    <MarcoIngresar>
      <VistaIngresar />
    </MarcoIngresar>
  )
}