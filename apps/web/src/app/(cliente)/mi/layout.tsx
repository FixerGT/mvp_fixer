import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { ZonaCliente } from '@/features/cuenta/components/zona-cliente'

export const metadata: Metadata = {
  title: 'Mi cuenta',
  robots: { index: false, follow: false },
}

export default function LayoutMiCuenta({ children }: { children: ReactNode }) {
  return <ZonaCliente>{children}</ZonaCliente>
}
