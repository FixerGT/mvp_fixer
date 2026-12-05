import type { Metadata } from 'next'
import { ConPanel } from '@/features/panel-shell/components/con-panel'
import { Resumen } from '@/features/resumen/components/resumen'

export const metadata: Metadata = { title: 'Resumen' }

export default function PaginaResumen() {
  return (
    <ConPanel>
      <Resumen />
    </ConPanel>
  )
}
