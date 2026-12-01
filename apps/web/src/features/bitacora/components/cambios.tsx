'use client'

import { useMemo } from 'react'
import { useServicios } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import type { Cambio, Nombres } from '../model/cambios'

/** Nombres de proveedores y servicios para traducir ids en la bitácora. */
export function useNombres(): Nombres {
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const servicios = useServicios()
  return useMemo(
    () => ({
      proveedores: Object.fromEntries((proveedores ?? []).map((p) => [p.id, p.nombre])),
      servicios: Object.fromEntries(servicios.map((s) => [s.id, s.nombre])),
    }),
    [proveedores, servicios],
  )
}

/** Expandible "antes → después" con los campos que cambiaron. */
export function DetalleCambios({ cambios, creacion }: { cambios: Cambio[]; creacion: boolean }) {
  if (cambios.length === 0) return null
  return (
    <details className="group mt-1">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-control text-[12.5px] lg:min-h-6 font-semibold text-anil select-none [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="transition-transform group-open:rotate-90">
          ›
        </span>
        {creacion ? 'Ver datos' : 'Ver antes → después'} ({cambios.length})
      </summary>
      <dl className="mt-1.5 space-y-1 rounded-control bg-soft px-3 py-2 text-[12.5px]">
        {cambios.map((c) => (
          <div key={c.campo} className="grid gap-x-3 sm:grid-cols-[130px_1fr]">
            <dt className="font-semibold text-mut">{c.campo}</dt>
            <dd className="min-w-0 break-words">
              {c.antes !== null && (
                <>
                  <span className="sr-only">Antes: </span>
                  <del className="text-mut decoration-coral-d/60">{c.antes}</del>
                  <span aria-hidden className="px-1.5 text-mut">
                    →
                  </span>
                  <span className="sr-only">. Después: </span>
                </>
              )}
              <ins className="font-medium no-underline">{c.despues ?? '—'}</ins>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
