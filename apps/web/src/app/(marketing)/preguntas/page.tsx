import type { Metadata } from 'next'
import { preguntasFrecuentes } from '@fixer/domain'
import { MarcoPublico } from '@/features/sitio-publico/components/marco-publico'
import { Preguntas } from '@/features/sitio-publico/components/preguntas'
import { JsonLd } from '@/shared/seo/json-ld'

export const metadata: Metadata = {
  title: 'Preguntas frecuentes',
  description: 'Pago, factura, horarios, zonas, cancelaciones y garantía de Fixer.',
  alternates: { canonical: '/preguntas' },
  openGraph: { title: 'Preguntas frecuentes · Fixer', description: 'Pago, factura, horarios, zonas, cancelaciones y garantía de Fixer.', url: '/preguntas', locale: 'es_GT', type: 'website' },
}

export default function PaginaPreguntas() {
  return (
    <MarcoPublico titulo="Preguntas frecuentes" intro="Lo que más nos preguntan antes de reservar.">
      <JsonLd
        datos={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: preguntasFrecuentes().map((p) => ({
            '@type': 'Question',
            name: p.pregunta,
            acceptedAnswer: { '@type': 'Answer', text: p.respuesta },
          })),
        }}
      />
      <Preguntas />
    </MarcoPublico>
  )
}
