'use client'

import { useState } from 'react'
import { TEXTOS_DEMO } from '../content/textos'
import { useAbrirComo } from '../hooks/use-abrir-como'
import type { ResultadoAtajo } from '../model/atajos'
import { PERSONAS_DEMO, type PersonaId } from '../model/personas'

/** «Entrar como…»: un botón por persona del recorrido. Solo se muestra en modo de prueba. */
export function EntrarComo({
  personas,
  cuentas = false,
}: {
  personas: readonly PersonaId[]
  cuentas?: boolean
}) {
  const t = TEXTOS_DEMO.entrar
  const abrirComo = useAbrirComo(cuentas)
  const [entrando, setEntrando] = useState<PersonaId | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (personas.length === 0) return null

  async function entrar(id: PersonaId) {
    if (entrando) return
    setEntrando(id)
    setError(null)
    let r: ResultadoAtajo
    try {
      r = await abrirComo(id, PERSONAS_DEMO[id].destino)
    } catch {
      r = { ok: false, mensaje: TEXTOS_DEMO.falloAtajo }
    }
    if (!r.ok) {
      setError(r.mensaje)
      setEntrando(null)
    }
  }

  return (
    <section aria-labelledby="demo-entrar" className="space-y-3">
      <div>
        <h2 id="demo-entrar" className="font-head text-[22px] font-bold text-ink">
          {t.titulo}
        </h2>
        <p className="mt-1 text-[15px] text-mut">{t.texto}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {personas.map((id) => {
          const p = PERSONAS_DEMO[id]
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => void entrar(id)}
                disabled={entrando !== null}
                aria-busy={entrando === id || undefined}
                className="flex min-h-14 w-full flex-col items-start justify-center rounded-card border-2 border-line bg-white px-4 py-2.5 text-left transition-colors hover:border-anil hover:bg-anil-l disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="text-[15.5px] font-semibold text-anil">
                  {entrando === id ? t.entrando : t.boton(p.corto)}
                </span>
                <span className="text-[13.5px] text-mut">
                  {p.papel} · {p.telefono.slice(0, 4)} {p.telefono.slice(4)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p role="status" className="text-[14px] font-medium text-coral-d empty:hidden">
        {error}
      </p>
    </section>
  )
}
