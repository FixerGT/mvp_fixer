import type { Metadata } from 'next'
import { MarcoIngresar } from '@/features/acceso/components/marco-ingresar'
import { VistaCrearCuenta } from '@/features/acceso/components/vista-crear-cuenta'

export const metadata: Metadata = {
  title: 'Crear cuenta',
  description: 'Crea tu cuenta de cliente en Fixer con tu teléfono y pide tu primera limpieza.',
}

export default function PaginaCrearCuenta() {
  return (
    <MarcoIngresar>
      <VistaCrearCuenta />
    </MarcoIngresar>
  )
}
