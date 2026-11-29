import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EditorPropiedadNueva } from '@/features/hogar/components/editor-propiedad'

export const metadata: Metadata = { title: 'Agregar propiedad' }

export default function NuevaPropiedad() {
  return (
    <Suspense fallback={<p className="p-6 text-mut">Cargando…</p>}>
      <EditorPropiedadNueva />
    </Suspense>
  )
}