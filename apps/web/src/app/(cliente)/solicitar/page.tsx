import type { Metadata } from 'next'
import { AsistenteSolicitud } from '@/features/solicitud/components/asistente-solicitud'

export const metadata: Metadata = {
  title: 'Pide tu limpieza',
  description:
    'Cuéntanos qué limpieza necesitas, dónde y cuándo. Te confirmamos el precio por WhatsApp.',
}

export default function Solicitar() {
  return <AsistenteSolicitud />
}
