import type { Metadata } from 'next'
import { politicasCliente } from '@fixer/domain'
import { MarcoPublico } from '@/features/sitio-publico/components/marco-publico'
import { Politicas } from '@/features/sitio-publico/components/politicas'

export const metadata: Metadata = {
  title: 'Políticas de cancelación y reprogramación',
  description: 'Cuándo cancelar o reprogramar sin costo, qué pasa si nadie abre y qué necesitamos de ti.',
  alternates: { canonical: '/politicas' },
  openGraph: { title: 'Políticas de cancelación y reprogramación · Fixer', description: 'Cuándo cancelar o reprogramar sin costo, qué pasa si nadie abre y qué necesitamos de ti.', url: '/politicas', locale: 'es_GT', type: 'website' },
}

export default function PaginaPoliticas() {
  return (
    <MarcoPublico titulo="Políticas" intro="Cómo cambiar tu reserva y qué esperamos de cada lado.">
      <Politicas bloques={politicasCliente()} />
    </MarcoPublico>
  )
}
