import type { Metadata } from 'next'
import { DocumentoLegal } from '@/features/legal/components/documento-legal'
import { PRIVACIDAD_FIXER } from '@/features/legal/content/privacidad'

export const metadata: Metadata = {
  title: 'Privacidad',
  description: 'Política de privacidad de Fixer.',
}

export default function Privacidad() {
  return <DocumentoLegal doc={PRIVACIDAD_FIXER} />
}