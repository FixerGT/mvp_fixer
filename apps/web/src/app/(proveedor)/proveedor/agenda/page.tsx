import type { Metadata } from 'next'
import { AgendaPersonal } from '@/features/proveedor/components/agenda-personal'
import { AGENDA } from '@/features/proveedor/content/textos'

export const metadata: Metadata = {
  title: 'Agenda',
  robots: { index: false },
}

export default function PaginaAgenda() {
  return (
    <>
      <h1 className="font-head text-[28px] font-bold text-ink">{AGENDA.titulo}</h1>
      <p className="mt-1 text-[16px] text-mut">{AGENDA.intro}</p>
      <div className="mt-6">
        <AgendaPersonal />
      </div>
    </>
  )
}
