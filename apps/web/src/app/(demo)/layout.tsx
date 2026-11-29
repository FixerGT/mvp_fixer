import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

/** Pantalla completa para el recorrido: sin barra del sitio ni del panel. */
export default function LayoutDemo({ children }: { children: ReactNode }) {
  return <div className="h-dvh overflow-hidden bg-bg">{children}</div>
}
