import type { Metadata } from 'next'
import { CORREO_ATENCION, RAZON_SOCIAL, TARIFARIO_VIGENTE } from '@fixer/domain'
import { JsonLd } from '@/shared/seo/json-ld'
import { SITIO_URL } from '@/shared/seo/sitio'
import { Landing } from '@/features/landing/components/landing'

const titulo = 'Fixer · Limpieza de casas en Guatemala'
const descripcion =
  'Pides la limpieza con precio fijo, pagas con tarjeta y llega personal verificado el día y el turno que elegiste. Zonas 1, 4, 5, 10 y 16 de la ciudad de Guatemala.'

export const metadata: Metadata = {
  title: { absolute: titulo },
  alternates: { canonical: '/' },
  description: descripcion,
  openGraph: {
    type: 'website',
    locale: 'es_GT',
    siteName: 'Fixer',
    title: titulo,
    description: descripcion,
  },
  twitter: { card: 'summary', title: titulo, description: descripcion },
}

export default function Inicio() {
  return (
    <>
      <JsonLd
        datos={{
          '@context': 'https://schema.org',
          '@type': ['Organization', 'LocalBusiness'],
          name: 'Fixer',
          legalName: RAZON_SOCIAL,
          url: SITIO_URL,
          logo: `${SITIO_URL}/icon.svg`,
          email: CORREO_ATENCION,
          description: 'Limpieza de casas y apartamentos a domicilio en la ciudad de Guatemala.',
          areaServed: TARIFARIO_VIGENTE.zonas.zonas.map((z) => ({ '@type': 'AdministrativeArea', name: `Zona ${z}, Ciudad de Guatemala` })),
          openingHoursSpecification: {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            opens: '08:00',
            closes: '17:00',
          },
          priceRange: 'Q129–Q789',
        }}
      />
      <Landing />
    </>
  )
}
