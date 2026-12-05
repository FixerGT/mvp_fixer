import type { Metadata } from 'next'
import { DocumentoLegal } from '@/features/legal/components/documento-legal'
import { TERMINOS_FIXER } from '@/features/legal/content/terminos'

export const metadata: Metadata = {
  title: 'Términos',
  description: 'Términos y condiciones de uso de Fixer.',
}

export default function Terminos() {
  return <DocumentoLegal doc={TERMINOS_FIXER} />
}