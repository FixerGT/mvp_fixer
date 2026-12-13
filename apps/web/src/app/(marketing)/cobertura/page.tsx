import type { Metadata } from 'next'
import { zonasTexto } from '@fixer/domain'
import { ListaEspera } from '@/features/sitio-publico/components/lista-espera'
import { Bloque, MarcoPublico } from '@/features/sitio-publico/components/marco-publico'

export const metadata: Metadata = {
  title: 'Zonas de cobertura',
  description: 'Limpiamos en las zonas 1, 4, 5, 10 y 16 de la ciudad de Guatemala. Si tu zona no está, te avisamos.',
  alternates: { canonical: '/cobertura' },
  openGraph: { title: 'Zonas de cobertura · Fixer', description: 'Limpiamos en las zonas 1, 4, 5, 10 y 16 de la ciudad de Guatemala. Si tu zona no está, te avisamos.', url: '/cobertura', locale: 'es_GT', type: 'website' },
}

export default function PaginaCobertura() {
  return (
    <MarcoPublico titulo="Cobertura" intro={`Por ahora llegamos a las zonas ${zonasTexto()} de la ciudad de Guatemala.`}>
      <Bloque titulo="¿Tu zona no está?">
        <p className="mb-4 text-[17px] text-mut">Déjanos tu número y te avisamos en cuanto lleguemos.</p>
        <ListaEspera />
      </Bloque>
    </MarcoPublico>
  )
}
