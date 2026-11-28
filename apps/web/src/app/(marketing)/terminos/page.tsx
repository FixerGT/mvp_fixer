import type { Metadata } from 'next'
import { PaginaLegal } from '@/features/landing/components/pagina-legal'

export const metadata: Metadata = {
  title: 'Términos',
  description: 'Términos de uso de Fixer. Versión en revisión con FIXO.',
}

export default function Terminos() {
  return (
    <PaginaLegal
      titulo="Términos de uso"
      puntos={[
        'Te confirmamos el precio antes de agendar el servicio.',
        'Pagas por transferencia y subes el comprobante. No aceptamos efectivo.',
        'Puedes cancelar antes de que empiece el servicio. Fixer confirma la política final al agendar.',
      ]}
    />
  )
}
