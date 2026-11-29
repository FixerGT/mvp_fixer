import type { Metadata } from 'next'
import { Landing } from '@/features/landing/components/landing'

const titulo = 'Fixer · Limpieza de casas en Guatemala'
const descripcion =
  'Pides la limpieza, te confirmamos el precio antes de agendar y llega personal verificado el día y el turno que elegiste. 17 municipios del departamento de Guatemala.'

export const metadata: Metadata = {
  title: { absolute: titulo },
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
  return <Landing />
}
