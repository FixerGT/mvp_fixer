import type { Metadata } from 'next'
import { PanelShell } from '@/features/panel-shell/components/panel-shell'

export const metadata: Metadata = {
  title: { default: 'Panel de Fixer', template: '%s · Panel de Fixer' },
  robots: { index: false, follow: false },
}

export default function PanelLayout({ children }: LayoutProps<'/panel'>) {
  return <PanelShell>{children}</PanelShell>
}
