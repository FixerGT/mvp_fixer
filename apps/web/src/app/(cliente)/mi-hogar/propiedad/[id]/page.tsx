import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EditorPropiedadExistente } from '@/features/hogar/components/editor-propiedad'

export const metadata: Metadata = { title: 'Editar propiedad' }

export default function EditarPropiedad() {
  return (
    <Suspense fallback={<p className="p-6 text-mut">Cargando…</p>}>
      <EditorPropiedadExistente />
    </Suspense>
  )
}