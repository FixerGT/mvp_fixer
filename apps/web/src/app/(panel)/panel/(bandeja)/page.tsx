import type { Metadata } from 'next'
import { SinSeleccion } from '@/features/bandeja/components/vista-bandeja'

export const metadata: Metadata = { title: 'Bandeja' }

export default function PanelBandeja() {
  return <SinSeleccion />
}
