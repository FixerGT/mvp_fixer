import type { Metadata } from 'next'
import { Abrir } from '@/features/pwa/components/abrir'

export const metadata: Metadata = {
  title: 'Fixer',
  robots: { index: false, follow: false },
}

export default function PaginaAbrir() {
  return <Abrir />
}
