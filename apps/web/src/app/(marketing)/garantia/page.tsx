import type { Metadata } from 'next'
import { garantiaTexto } from '@fixer/domain'
import { MarcoPublico } from '@/features/sitio-publico/components/marco-publico'
import { Politicas } from '@/features/sitio-publico/components/politicas'

export const metadata: Metadata = {
  title: 'Garantía y reclamos',
  description: 'Repaso sin costo, daños cubiertos hasta Q1,000 por servicio y respuesta rápida a tus quejas.',
  alternates: { canonical: '/garantia' },
  openGraph: { title: 'Garantía y reclamos · Fixer', description: 'Repaso sin costo, daños cubiertos hasta Q1,000 por servicio y respuesta rápida a tus quejas.', url: '/garantia', locale: 'es_GT', type: 'website' },
}

export default function PaginaGarantia() {
  return (
    <MarcoPublico titulo="Garantía" intro="Si algo no queda bien, lo arreglamos.">
      <Politicas bloques={garantiaTexto()} />
    </MarcoPublico>
  )
}
