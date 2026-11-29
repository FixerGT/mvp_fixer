import type { Metadata } from 'next'
import { MarcoIngresar } from '@/features/acceso/components/marco-ingresar'
import { VistaEntrarEquipo } from '@/features/acceso/components/vista-entrar-equipo'

export const metadata: Metadata = {
  title: 'Entrar al panel',
  description: 'Acceso del equipo Fixer al panel.',
  robots: { index: false },
}

export default function PaginaEntrarEquipo() {
  return (
    <MarcoIngresar>
      <VistaEntrarEquipo />
    </MarcoIngresar>
  )
}