import type { Metadata } from 'next'
import { NOSOTROS } from '@fixer/domain'
import { Bloque, Lista, MarcoPublico } from '@/features/sitio-publico/components/marco-publico'

export const metadata: Metadata = {
  title: 'Quiénes somos',
  description: 'Fixer es de Manos Expertas, S.A. Verificamos a cada persona que limpia tu casa.',
  alternates: { canonical: '/nosotros' },
  openGraph: { title: 'Quiénes somos · Fixer', description: 'Fixer es de Manos Expertas, S.A. Verificamos a cada persona que limpia tu casa.', url: '/nosotros', locale: 'es_GT', type: 'website' },
}

export default function PaginaNosotros() {
  return (
    <MarcoPublico titulo="Quiénes somos" intro={NOSOTROS.quienes}>
      <Bloque titulo="Así trabajamos">
        <Lista items={NOSOTROS.asiTrabajamos} />
      </Bloque>
    </MarcoPublico>
  )
}
