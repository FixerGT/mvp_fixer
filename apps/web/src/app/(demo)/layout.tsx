import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

/** Recorrido a pantalla completa: sin barra del sitio ni del panel. */
export default function LayoutDemo({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-bg">{children}</div>
}
