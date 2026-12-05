import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EditorHogarNuevo } from '@/features/hogar/components/editor-hogar'

export const metadata: Metadata = {
  title: 'Agregar casa',
  robots: { index: false },
}

export default function PaginaCasaNueva() {
  return (
    <Suspense fallback={<p className="p-6 text-mut">Cargando…</p>}>
      <EditorHogarNuevo />
    </Suspense>
  )
}