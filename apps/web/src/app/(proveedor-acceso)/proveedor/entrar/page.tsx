import type { Metadata } from 'next'
import { MarcoIngresar } from '@/features/acceso/components/marco-ingresar'
import { VistaEntrarProveedor } from '@/features/proveedor/components/vista-entrar-proveedor'

export const metadata: Metadata = {
  title: 'Entrar como proveedor',
  robots: { index: false },
}

export default function PaginaEntrarProveedor() {
  return (
    <MarcoIngresar>
      <VistaEntrarProveedor />
    </MarcoIngresar>
  )
}