'use client'

import Link from 'next/link'
import { Boton, claseBoton } from '@/shared/ui/boton'
import { TEXTOS_DEMO } from '../content/textos'
import { GUION, type Escena } from '../model/guion'
import { PERSONAS_DEMO } from '../model/personas'
import { IconoAnterior, IconoRayo, IconoSiguiente } from './iconos'

export interface AvisoEscena {
  ok: boolean
  mensaje: string
}

interface Props {
  indice: number
  escena: Escena
  esPrimero: boolean
  esUltimo: boolean
  ir: (i: number) => void
  avanzar: () => void
  retroceder: () => void
  /** Solo si la escena tiene atajo y hay modo de prueba. */
  alHacer?: () => void
  haciendo: boolean
  aviso: AvisoEscena | null
  /** Ruta que muestra la pantalla, para abrirla en esta pestaña. */
  url: string | null
}

const tamanoBoton = 'min-h-11! px-4! text-[15px]'

/** En qué escena vamos, qué pasa y por qué importa, y los botones para moverse. */
export function Controlador({
  indice,
  escena,
  esPrimero,
  esUltimo,
  ir,
  avanzar,
  retroceder,
  alHacer,
  haciendo,
  aviso,
  url,
}: Props) {
  const t = TEXTOS_DEMO.recorrido
  const persona = PERSONAS_DEMO[escena.quien]
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-card border border-line bg-white p-4 lg:p-5">
      <div aria-live="polite">
        <div key={escena.id} className="demo-entra flex items-start gap-3">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full bg-anil font-head text-[17px] font-extrabold text-white"
          >
            {indice + 1}
          </span>
          <div className="min-w-0">
            <h3 className="font-head text-[20px] leading-tight font-bold text-ink lg:text-[22px]">
              <span className="sr-only">{t.escena(indice + 1, GUION.length)}: </span>
              {escena.titulo}
            </h3>
            <p className="mt-1 text-[13.5px] font-semibold text-anil">
              {t.quien(persona.nombre, persona.papel)}
            </p>
            <p className="mt-2 text-[15px] leading-snug text-mut">{escena.nota}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Boton
          variante="secundario"
          onClick={retroceder}
          disabled={esPrimero}
          aria-label={t.anterior}
          className={`${tamanoBoton} w-11 px-0!`}
        >
          <IconoAnterior />
        </Boton>
        {alHacer && (
          <Boton
            variante="fantasma"
            onClick={alHacer}
            disabled={haciendo}
            aria-busy={haciendo || undefined}
            className={tamanoBoton}
          >
            <IconoRayo />
            {haciendo ? t.haciendo : t.hacerlo}
          </Boton>
        )}
        <Boton
          variante="principal"
          onClick={esUltimo ? () => ir(0) : avanzar}
          className={`${tamanoBoton} ml-auto`}
        >
          {esUltimo ? t.alFinal : t.siguiente}
          {!esUltimo && <IconoSiguiente />}
        </Boton>
      </div>

      <div role="status" className="empty:hidden">
        {aviso && (
          <p
            className={`demo-entra rounded-control px-3 py-2 text-[14px] font-medium ${
              aviso.ok ? 'bg-ok-l text-ok' : 'bg-coral-l text-coral-d'
            }`}
          >
            {aviso.mensaje}
          </p>
        )}
      </div>

      {url && (
        <Link
          href={url}
          className={claseBoton('fantasma', 'min-h-11! self-start px-3! text-[14.5px]')}
        >
          {t.abrirAqui}
        </Link>
      )}
    </div>
  )
}

/** Todas las escenas: se puede saltar a cualquiera. */
export function ListaEscenas({ indice, ir }: { indice: number; ir: (i: number) => void }) {
  const t = TEXTOS_DEMO.recorrido
  return (
    <nav aria-label={t.escenas} className="rounded-card border border-line bg-white p-3">
      <ol className="grid gap-0.5">
        {GUION.map((e, i) => (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => ir(i)}
              aria-current={i === indice ? 'step' : undefined}
              className="flex min-h-10 w-full items-center gap-2.5 rounded-control px-2 text-left text-[14px] text-mut transition-colors hover:bg-anil-l hover:text-anil aria-[current=step]:bg-anil-l aria-[current=step]:font-semibold aria-[current=step]:text-anil"
            >
              <span aria-hidden className="w-5 shrink-0 text-right tabular-nums">
                {i + 1}
              </span>
              <span className="min-w-0">{e.titulo}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-2 hidden text-[12.5px] text-mut lg:block">{t.teclado}</p>
    </nav>
  )
}
