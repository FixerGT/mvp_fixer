'use client'

import { Boton } from '@/shared/ui/boton'
import { TEXTOS_DEMO } from '../content/textos'
import { GUION, type PasoGuion } from '../model/guion'
import { IconoAnterior, IconoRayo, IconoSiguiente } from './iconos'

export interface AvisoPaso {
  ok: boolean
  mensaje: string
}

interface Props {
  indice: number
  paso: PasoGuion
  esPrimero: boolean
  esUltimo: boolean
  ir: (i: number) => void
  avanzar: () => void
  retroceder: () => void
  /** Solo si el paso tiene atajo. */
  alHacer?: () => void
  haciendo: boolean
  aviso: AvisoPaso | null
}

const tamanoBoton = 'min-h-11! px-4! text-[15px]'

/** Barra del recorrido: en qué paso vamos, qué pasa y por qué importa, y los botones para moverse. */
export function Controlador({
  indice,
  paso,
  esPrimero,
  esUltimo,
  ir,
  avanzar,
  retroceder,
  alHacer,
  haciendo,
  aviso,
}: Props) {
  const t = TEXTOS_DEMO
  return (
    <section
      aria-label="Controles del recorrido"
      className="shrink-0 border-t border-line bg-white px-4 py-3 shadow-[0_-8px_24px_-16px_rgb(23_21_94/0.25)] lg:px-6 lg:py-4"
    >
      <div className="mx-auto flex max-w-[1680px] flex-col gap-3 lg:flex-row lg:items-center lg:gap-8">
        <div aria-live="polite" className="min-w-0 flex-1">
          <div key={paso.id} className="demo-entra flex items-start gap-3">
            <span
              aria-hidden
              className="font-head grid size-9 shrink-0 place-items-center rounded-full bg-anil text-[17px] font-extrabold text-white"
            >
              {indice + 1}
            </span>
            <div className="min-w-0">
              <h2 className="font-head text-[19px] lg:text-[22px]">
                <span className="sr-only">{t.paso(indice + 1, GUION.length)}: </span>
                {paso.titulo}
              </h2>
              <p className="mt-1 max-w-[72ch] text-[14.5px] leading-snug text-mut lg:text-[15px]">
                {paso.nota}
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2.5 lg:items-end">
          <nav aria-label="Pasos del recorrido">
            <ol className="flex flex-wrap items-center gap-0.5">
              {GUION.map((p, i) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => ir(i)}
                    aria-current={i === indice ? 'step' : undefined}
                    aria-label={`${t.paso(i + 1, GUION.length)}: ${p.titulo}`}
                    title={p.titulo}
                    className="grid h-6 place-items-center rounded-full px-0.5"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                        i === indice ? 'w-7 bg-anil' : i < indice ? 'w-4 bg-anil/45' : 'w-4 bg-line'
                      }`}
                    />
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <div className="flex items-center gap-2">
            <Boton
              variante="secundario"
              onClick={retroceder}
              disabled={esPrimero}
              aria-label={t.anterior}
              className={`${tamanoBoton} max-sm:w-11 max-sm:px-0!`}
            >
              <IconoAnterior />
              <span className="max-sm:hidden">{t.anterior}</span>
            </Boton>
            {alHacer && (
              <Boton
                variante="fantasma"
                onClick={alHacer}
                disabled={haciendo}
                aria-busy={haciendo || undefined}
                className={`${tamanoBoton} max-sm:flex-1`}
              >
                <IconoRayo />
                {haciendo ? t.haciendo : t.hacerlo}
              </Boton>
            )}
            <Boton
              variante="principal"
              onClick={esUltimo ? () => ir(0) : avanzar}
              className={`${tamanoBoton} max-sm:flex-1 ${alHacer ? '' : 'ml-auto lg:ml-0'}`}
            >
              {esUltimo ? t.alFinal : t.siguiente}
              {!esUltimo && <IconoSiguiente />}
            </Boton>
          </div>
          <p className="hidden text-[12.5px] text-mut lg:block">{t.teclado}</p>
        </div>
      </div>

      <div role="status" className="mx-auto max-w-[1680px]">
        {aviso && (
          <p
            className={`demo-entra mt-2.5 rounded-control px-3 py-2 text-[14px] font-medium ${
              aviso.ok ? 'bg-ok-l text-ok' : 'bg-coral-l text-coral-d'
            }`}
          >
            {aviso.mensaje}
          </p>
        )}
      </div>
    </section>
  )
}
