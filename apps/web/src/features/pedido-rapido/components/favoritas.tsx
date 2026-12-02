'use client'

import type { Actor, Favorita } from '@fixer/domain'
import { useState } from 'react'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { PerfilPersona } from '@/shared/ui/perfil-persona'
import { FAVORITAS } from '../content/textos'

/** Personas que el cliente guardó como favoritas, con su calificación. */
export function Favoritas({ favoritas, actor }: { favoritas: Favorita[]; actor: Actor }) {
  const ids = favoritas.map((f) => f.proveedorId)
  const perfiles = useConsulta(`perfiles:${ids.join(',')}`, (r) =>
    ids.length ? r.perfilesPersonal(ids) : Promise.resolve([]),
  )
  const [error, setError] = useState<string | null>(null)
  if (favoritas.length === 0 || !perfiles) return null

  async function quitar(id: string) {
    setError(null)
    const r = await repositorio().quitarFavorita(id, actor)
    if (!r.ok) setError(r.error.mensaje)
  }

  return (
    <section aria-labelledby="favoritas-titulo" className="space-y-2">
      <h2 id="favoritas-titulo" className="font-ui text-[18px] font-semibold">
        {FAVORITAS.titulo}
      </h2>
      <p className="text-[14px] text-mut">{FAVORITAS.ayuda}</p>
      <ul className="space-y-3">
        {perfiles.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2">
            <PerfilPersona perfil={p} tamano="compacto" />
            <button
              type="button"
              onClick={() => void quitar(p.id)}
              aria-label={FAVORITAS.quitar(p.nombrePila)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[20px] text-mut hover:bg-soft hover:text-coral-d"
            >
              <span aria-hidden>×</span>
            </button>
          </li>
        ))}
      </ul>
      <Alerta mensaje={error} />
    </section>
  )
}
