import type { Metadata } from 'next'
import { MarcoIngresar } from '@/features/acceso/components/marco-ingresar'
import { VistaIngresar } from '@/features/acceso/components/vista-ingresar'

export const metadata: Metadata = {
  title: 'Ingresar',
  description: 'Entra a tu cuenta de cliente de Fixer con tu teléfono.',
}

export default function PaginaIngresar() {
  return (
    <MarcoIngresar>
      <VistaIngresar />
    </MarcoIngresar>
  )
}