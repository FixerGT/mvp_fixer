import type { Metadata } from 'next'
import { FIXO_CONFIG } from '@fixer/domain'
import { PaginaLegal } from '@/features/landing/components/pagina-legal'

export const metadata: Metadata = {
  title: 'Privacidad',
  description: 'Aviso de privacidad de Fixer. Versión en revisión con FIXO.',
}

export default function Privacidad() {
  return (
    <PaginaLegal
      titulo="Aviso de privacidad"
      puntos={[
        'Pedimos solo los datos necesarios para coordinar tu servicio.',
        `Tu DPI se usa para validar el pago y se borra a los ${FIXO_CONFIG.retencionDpiDias} días.`,
        'Solo el equipo autorizado de Fixer ve tus datos.',
      ]}
    />
  )
}
