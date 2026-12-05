import type { Metadata } from 'next'
import { RequiereSesionEquipo } from '@/features/acceso/components/requiere-sesion'
import { PanelShell } from '@/features/panel-shell/components/panel-shell'

export const metadata: Metadata = {
  title: { default: 'Panel de Fixer', template: '%s · Panel de Fixer' },
  robots: { index: false, follow: false },
}

export default function PanelLayout({ children }: LayoutProps<'/panel'>) {
  return (
    <RequiereSesionEquipo>
      <PanelShell>{children}</PanelShell>
    </RequiereSesionEquipo>
  )
}
