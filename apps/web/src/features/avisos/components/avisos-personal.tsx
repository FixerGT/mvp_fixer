'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { AVISOS } from '../content/textos'
import { useAvisos } from '../hooks/use-avisos'

/**
 * Lo que cambió en los servicios de la persona del personal (servicio nuevo, otra fecha, ya no
 * le toca, se canceló). Solo los no leídos; «Entendido» los quita.
 */
export function AvisosPersonal({ proveedorId, className = '' }: { proveedorId: string; className?: string }) {
  const actor = useMemo(() => ({ tipo: 'proveedor' as const, id: proveedorId, nombre: '' }), [proveedorId])
  const { avisos, marcar } = useAvisos(actor)
  const nuevos = (avisos ?? []).filter((a) => !a.leido)
  if (nuevos.length === 0) return null

  return (
    <section aria-labelledby="avisos-personal" className={`rounded-card border-2 border-sol bg-sol-l/50 p-4 ${className}`}>
      <h2 id="avisos-personal" className="font-ui text-[18px] font-bold text-ink">
        {AVISOS.personalTitulo}
      </h2>
      <ul className="mt-3 space-y-3">
        {nuevos.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-white px-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                {a.ruta === '/proveedor' ? (
                  a.titulo
                ) : (
                  <Link href={a.ruta} className="underline underline-offset-4">
                    {a.titulo}
                  </Link>
                )}
              </p>
              <p className="text-[15px] text-mut">{a.texto}</p>
            </div>
            <button
              type="button"
              onClick={() => void marcar([a.id])}
              className="inline-flex min-h-11 items-center rounded-control px-3 text-[15px] font-semibold text-anil hover:bg-anil-l"
            >
              {AVISOS.entendido}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
