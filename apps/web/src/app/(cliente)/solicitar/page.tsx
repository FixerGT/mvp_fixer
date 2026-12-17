import type { Metadata } from 'next'
import { AsistenteSolicitud } from '@/features/solicitud/components/asistente-solicitud'

export const metadata: Metadata = {
  title: 'Pide tu limpieza',
  description:
    'Cuéntanos qué limpieza necesitas, dónde y cuándo. Ves el precio al instante y pagas con tarjeta.',
}

export default function Solicitar() {
  return <AsistenteSolicitud />
}
