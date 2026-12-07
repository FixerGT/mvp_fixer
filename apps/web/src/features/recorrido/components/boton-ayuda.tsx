'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { AYUDA_PUERTA } from '../content/ayuda-puerta'
import { PASOS_PUERTA } from '../content/pasos-puerta'
import { lanzarRecorrido } from '../hooks/use-recorrido'
import type { PuertaRecorrido } from '../model/recorrido'

/** Signo ? : respuestas cortas y, si hace falta, la guía de esa puerta. */
export function BotonAyuda({ puerta }: { puerta: PuertaRecorrido }) {
  const router = useRouter()
  const ayuda = AYUDA_PUERTA[puerta]
  const [abierto, setAbierto] = useState(false)
  const verDespues = useRef(false)

  function cerrar() {
    setAbierto(false)
  }

  function alCerrar() {
    setAbierto(false)
    if (!verDespues.current) return
    verDespues.current = false
    // El diálogo tiene que cerrarse antes: si sigue abierto, la guía no arranca.
    window.setTimeout(() => {
      lanzarRecorrido((ruta) => router.push(ruta), { puerta, pasos: PASOS_PUERTA[puerta] })
    }, 0)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft text-mut hover:text-ink"
        aria-label="Ayuda"
        data-tour="boton-recorrido"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 0 1 4.6 1.2c0 1.7-2.1 2-2.1 3.3M12 17.5h.01" />
        </svg>
      </button>
      <Dialogo abierto={abierto} alCerrar={alCerrar} titulo={ayuda.titulo} descripcion={ayuda.intro}>
        <ul className="grid gap-3">
          {ayuda.puntos.map((p) => (
            <li key={p.pregunta}>
              <p className="font-semibold text-ink">{p.pregunta}</p>
              <p className="mt-1 text-mut">{p.respuesta}</p>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Boton type="button" variante="fantasma" onClick={cerrar}>
            Cerrar
          </Boton>
          <Boton
            type="button"
            onClick={() => {
              verDespues.current = true
              cerrar()
            }}
          >
            Ver recorrido
          </Boton>
        </div>
      </Dialogo>
    </>
  )
}
