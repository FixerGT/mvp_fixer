'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Boton } from '@/shared/ui/boton'
import { lanzarRecorrido } from '@/features/recorrido/hooks/use-recorrido'
import { PREGUNTAS_FAQ } from '../content/faq'

export function VistaAyuda() {
  const router = useRouter()
  const [texto, setTexto] = useState('')
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set())

  const lista = useMemo(() => {
    const t = texto.trim().toLowerCase()
    if (!t) return PREGUNTAS_FAQ
    return PREGUNTAS_FAQ.filter(
      (p) =>
        p.pregunta.toLowerCase().includes(t) ||
        p.respuesta.toLowerCase().includes(t) ||
        p.palabrasClave.toLowerCase().includes(t),
    )
  }, [texto])

  return (
    <div className="mx-auto max-w-3xl px-4 py-6" data-tour="ayuda-contenido">
      <h1 className="font-ui text-[20px] font-semibold">Ayuda</h1>
      <p className="mt-1 text-[13.5px] text-mut">Respuestas cortas para el día a día del equipo.</p>

      <div className="mt-4 flex flex-wrap gap-3">
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar en las preguntas"
          className="h-11 min-w-[12rem] flex-1 rounded-control border border-line px-3 text-[13.5px]"
          aria-label="Buscar en las preguntas"
        />
        <Boton
          type="button"
          variante="secundario"
          className="min-h-11!"
          onClick={() =>
            lanzarRecorrido(
              (ruta) => router.push(ruta),
              typeof window !== 'undefined' ? window.location.pathname : '/panel/ayuda',
            )
          }
        >
          Ver el recorrido otra vez
        </Boton>
      </div>

      <ul className="mt-5 divide-y divide-line rounded-card border border-line bg-white">
        {lista.map((p) => {
          const abierto = abiertos.has(p.id)
          return (
            <li key={p.id}>
              <h2>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[14px] font-semibold"
                  aria-expanded={abierto}
                  onClick={() =>
                    setAbiertos((prev) => {
                      const next = new Set(prev)
                      if (next.has(p.id)) next.delete(p.id)
                      else next.add(p.id)
                      return next
                    })
                  }
                >
                  {p.pregunta}
                  <span aria-hidden className="text-anil">
                    {abierto ? '−' : '+'}
                  </span>
                </button>
              </h2>
              {abierto && <p className="px-4 pb-4 text-[13.5px] text-mut">{p.respuesta}</p>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}