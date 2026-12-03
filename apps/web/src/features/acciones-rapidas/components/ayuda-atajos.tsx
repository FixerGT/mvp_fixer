'use client'

import { BotonPanel, Dialogo, PieAcciones } from '@/features/panel-shell/components/ui'
import { ACCIONES } from '@/features/operacion/content/textos'
import type { Atajo } from '../model/atajos'

/** Lista de atajos de una vista. Se abre con «?» o con el botón «Atajos» (solo escritorio). */
export function AyudaAtajos({
  atajos,
  abierto,
  alCerrar,
}: {
  atajos: readonly Atajo[]
  abierto: boolean
  alCerrar: () => void
}) {
  return (
    <Dialogo abierto={abierto} alCerrar={alCerrar} titulo={ACCIONES.atajosTitulo} descripcion={ACCIONES.atajosDescripcion}>
      <dl className="space-y-1.5">
        {atajos.map((a) => (
          <div key={a.descripcion} className="flex items-center justify-between gap-4">
            <dt className="flex gap-1">
              {a.teclas.map((t) => (
                <kbd key={t} className="min-w-7 rounded border border-line bg-soft px-1.5 py-0.5 text-center font-ui text-[12px] font-semibold">
                  {t}
                </kbd>
              ))}
            </dt>
            <dd className="text-right">{a.descripcion}</dd>
          </div>
        ))}
      </dl>
      <PieAcciones>
        <BotonPanel onClick={alCerrar}>{ACCIONES.cerrar}</BotonPanel>
      </PieAcciones>
    </Dialogo>
  )
}

/** Botón «Atajos», visible solo en escritorio. */
export function BotonAtajos({ onClick }: { onClick: () => void }) {
  return (
    <BotonPanel variante="fantasma" className="hidden lg:inline-flex" onClick={onClick} aria-keyshortcuts="?">
      {ACCIONES.atajos}
    </BotonPanel>
  )
}
