'use client'

import type { ReactNode } from 'react'
import { ConPanel } from '@/features/panel-shell/components/con-panel'

/** Marco de las páginas de gestión del panel: título, texto corto y contenido con scroll. */
export function PaginaPanel({ titulo, texto, children }: { titulo: string; texto?: string; children: ReactNode }) {
  return (
    <ConPanel>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-5xl gap-4 p-4 lg:p-6">
          <header>
            <h1 className="font-ui text-[20px] font-semibold tracking-normal">{titulo}</h1>
            {texto && <p className="mt-0.5 text-mut">{texto}</p>}
          </header>
          {children}
        </div>
      </div>
    </ConPanel>
  )
}

export function SoloAdmin({ esAdmin, children }: { esAdmin: boolean; children: ReactNode }) {
  if (!esAdmin) return <p className="rounded-card border border-line bg-white p-4 text-mut">Esta sección es solo para administración.</p>
  return <>{children}</>
}
