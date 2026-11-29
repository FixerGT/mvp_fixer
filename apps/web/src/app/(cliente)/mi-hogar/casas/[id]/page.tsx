import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EditorHogarExistente } from '@/features/hogar/components/editor-hogar'

export const metadata: Metadata = {
  title: 'Editar casa',
  robots: { index: false },
}

export default function PaginaEditarCasa() {
  return (
    <Suspense fallback={<p className="p-6 text-mut">Cargando…</p>}>
      <EditorHogarExistente />
    </Suspense>
  )
}