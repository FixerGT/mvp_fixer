'use client'

import Link from 'next/link'
import { useState, type MouseEvent } from 'react'
import { TEXTOS_DEMO } from '../content/textos'
import { useAbrirComo } from '../hooks/use-abrir-como'
import { resolverDestino, type ContextoGuion } from '../model/guion'
import { TODAS_LAS_PANTALLAS, type Pantalla } from '../model/pantallas'
import { PERSONAS_DEMO } from '../model/personas'

const SIN_DATOS: ContextoGuion = { servicio: null, casa: null }

/**
 * Lista de rutas por rol. En modo de prueba, las que tienen persona se abren con su cuenta;
 * sin modo de prueba son enlaces normales (cada entrada pide su código).
 */
export function TodasLasPantallas({
  contexto,
  conCuentas,
}: {
  contexto: ContextoGuion | null
  conCuentas: boolean
}) {
  const t = TEXTOS_DEMO.pantallas
  const abrirComo = useAbrirComo()
  const [error, setError] = useState<string | null>(null)
  const ctx = contexto ?? SIN_DATOS

  async function abrir(e: MouseEvent<HTMLAnchorElement>, p: Pantalla, href: string) {
    if (!conCuentas || !p.quien) return
    // Clic normal: entra con la cuenta y navega. Con Ctrl/Cmd se abre aparte, sin cambiar nada.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    setError(null)
    const r = await abrirComo(p.quien, href)
    if (!r.ok) setError(r.mensaje)
  }

  return (
    <section aria-labelledby="demo-pantallas" className="space-y-4">
      <div>
        <h2 id="demo-pantallas" className="font-head text-[22px] font-bold text-ink">
          {t.titulo}
        </h2>
        {conCuentas && <p className="mt-1 text-[15px] text-mut">{t.texto}</p>}
      </div>
      <p role="status" className="text-[14px] font-medium text-coral-d empty:hidden">
        {error}
      </p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {TODAS_LAS_PANTALLAS.map((grupo) => (
          <section
            key={grupo.id}
            aria-labelledby={`demo-grupo-${grupo.id}`}
            className="rounded-card border border-line bg-white p-4"
          >
            <h3
              id={`demo-grupo-${grupo.id}`}
              className="font-ui text-[16px] font-semibold text-ink"
            >
              {grupo.titulo}
            </h3>
            <ul className="mt-2 divide-y divide-line">
              {grupo.pantallas.map((p) => {
                const href = resolverDestino(p.destino, ctx)
                return (
                  <li key={p.ruta} className="py-2">
                    <Link
                      href={href}
                      onClick={(e) => void abrir(e, p, href)}
                      className="inline-flex min-h-8 items-center rounded-control font-mono text-[14px] font-semibold break-all text-anil underline-offset-2 hover:underline"
                    >
                      {p.ruta}
                    </Link>
                    {conCuentas && p.quien && (
                      <span className="ml-2 text-[13px] text-mut">
                        {t.como(PERSONAS_DEMO[p.quien].corto)}
                      </span>
                    )}
                    <p className="text-[14px] leading-snug text-mut">{p.que}</p>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </section>
  )
}
