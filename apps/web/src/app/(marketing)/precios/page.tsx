import type { Metadata } from 'next'
import { TARIFARIO_VIGENTE } from '@fixer/domain'
import { Precios } from '@/features/sitio-publico/components/precios'
import { MarcoPublico } from '@/features/sitio-publico/components/marco-publico'
import { JsonLd } from '@/shared/seo/json-ld'

export const metadata: Metadata = {
  title: 'Precios de limpieza en Guatemala',
  description: 'Cocina y baños, Express y Esencial con precio fijo, IVA incluido y pago con tarjeta sin recargo.',
  alternates: { canonical: '/precios' },
  openGraph: { title: 'Precios de limpieza en Guatemala · Fixer', description: 'Cocina y baños, Express y Esencial con precio fijo, IVA incluido y pago con tarjeta sin recargo.', url: '/precios', locale: 'es_GT', type: 'website' },
}

export default function PaginaPrecios() {
  return (
    <MarcoPublico titulo="Precios" intro="Precio fijo, con IVA incluido y sin recargo por pagar con tarjeta.">
      <JsonLd datos={datosDeOferta()} />
      <Precios />
    </MarcoPublico>
  )
}

function datosDeOferta() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Limpieza de casas a domicilio',
    provider: { '@type': 'Organization', name: 'Fixer' },
    areaServed: { '@type': 'City', name: 'Ciudad de Guatemala' },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Servicios de limpieza',
      itemListElement: TARIFARIO_VIGENTE.paquetes.map((p) => ({
        '@type': 'Offer',
        name: p.nombre,
        priceCurrency: 'GTQ',
        price: (p.precio.semana / 100).toFixed(2),
        itemOffered: { '@type': 'Service', name: p.nombre, description: p.tamano },
      })),
    },
  }
}
