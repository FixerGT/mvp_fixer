'use client'

import { useId, useRef, type CSSProperties } from 'react'
import { TEXTOS_DEMO } from '../content/textos'
import { useTamano } from '../hooks/use-medidas'
import type { Marco } from '../model/guion'
import { IconoRecargar } from './iconos'

/** Tamaño real de las pantallas dentro de los marcos; en escritorio se reducen para caber. */
const TELEFONO = { ancho: 390, alto: 844 }
const ANCHO_EQUIPO = 1200
const BISEL = 10
const BARRA_NAVEGADOR = 28

interface Props {
  marco: Marco
  /** null mientras se encuentran los datos del paso. */
  url: string | null
  resaltado: boolean
  /** En móvil y tableta se ve un marco a la vez. */
  visibleEnMovil: boolean
  escritorio: boolean
  /** Cambia para volver a cargar la pantalla aunque la ruta sea la misma. */
  recarga: number
  alRecargar: () => void
}

interface Medidas {
  caja: CSSProperties
  pantalla: CSSProperties
}

function medir(
  esTelefono: boolean,
  escritorio: boolean,
  area: { ancho: number; alto: number } | null,
): Medidas {
  if (!escritorio || !area)
    return { caja: { width: '100%', height: '100%' }, pantalla: { width: '100%', height: '100%' } }
  if (esTelefono) {
    const e = Math.max(
      0.2,
      Math.min((area.ancho - 2 * BISEL) / TELEFONO.ancho, (area.alto - 2 * BISEL) / TELEFONO.alto),
    )
    return {
      caja: { width: TELEFONO.ancho * e + 2 * BISEL, height: TELEFONO.alto * e + 2 * BISEL },
      pantalla: {
        width: TELEFONO.ancho,
        height: TELEFONO.alto,
        transform: `scale(${e})`,
        transformOrigin: '0 0',
      },
    }
  }
  const e = Math.max(0.2, Math.min(1, area.ancho / ANCHO_EQUIPO))
  return {
    caja: { width: area.ancho, height: area.alto },
    pantalla: {
      width: area.ancho / e,
      height: (area.alto - BARRA_NAVEGADOR) / e,
      transform: `scale(${e})`,
      transformOrigin: '0 0',
    },
  }
}

/** Un marco del recorrido: rótulo, teléfono o ventana, y la pantalla real de Fixer dentro. */
export function MarcoPantalla({
  marco,
  url,
  resaltado,
  visibleEnMovil,
  escritorio,
  recarga,
  alRecargar,
}: Props) {
  const area = useRef<HTMLDivElement>(null)
  const tamano = useTamano(area)
  const tid = useId()
  const { largo } = TEXTOS_DEMO.marcos[marco]
  const esTelefono = marco !== 'equipo'
  const { caja, pantalla } = medir(esTelefono, escritorio, tamano)
  const conAparato = escritorio && tamano

  const forma = !conAparato
    ? 'rounded-card border border-line bg-white'
    : esTelefono
      ? 'rounded-[34px] bg-ink p-[10px] shadow-float'
      : 'rounded-card border border-line bg-white shadow-float'
  const realce = resaltado
    ? 'outline-[3px] outline-offset-4 outline-anil'
    : 'outline-[3px] outline-offset-4 outline-transparent'

  return (
    <section
      aria-labelledby={tid}
      className={`${visibleEnMovil ? 'flex' : 'hidden'} min-h-0 min-w-0 flex-1 flex-col gap-2 lg:flex`}
    >
      <div className="flex min-h-9 items-center gap-2">
        <h2
          id={tid}
          className={`font-ui text-[14px] font-semibold tracking-normal ${resaltado ? 'text-anil' : 'text-mut'}`}
        >
          {largo}
        </h2>
        {resaltado && (
          <span className="demo-entra shrink-0 rounded-full bg-sol px-2 py-0.5 text-[12px] font-bold whitespace-nowrap text-ink">
            {TEXTOS_DEMO.aquiPasa}
          </span>
        )}
        <button
          type="button"
          onClick={alRecargar}
          aria-label={TEXTOS_DEMO.recargar(largo)}
          title={TEXTOS_DEMO.recargar(largo)}
          className="ml-auto grid size-9 shrink-0 place-items-center rounded-full text-mut transition-colors hover:bg-anil-l hover:text-anil"
        >
          <IconoRecargar />
        </button>
      </div>

      <div ref={area} className="relative flex min-h-0 flex-1 items-center justify-center">
        <div style={caja} className={`demo-marco flex flex-col overflow-hidden ${forma} ${realce}`}>
          {conAparato && !esTelefono && (
            <div
              aria-hidden
              className="flex h-7 shrink-0 items-center gap-1.5 border-b border-line bg-soft px-3"
            >
              <span className="size-2.5 rounded-full bg-coral/70" />
              <span className="size-2.5 rounded-full bg-sol" />
              <span className="size-2.5 rounded-full bg-ok/60" />
            </div>
          )}
          <div
            className={`relative min-h-0 flex-1 overflow-hidden bg-white ${conAparato && esTelefono ? 'rounded-[24px]' : ''}`}
          >
            {url ? (
              <iframe
                key={recarga}
                src={url}
                title={largo}
                // La pantalla del personal escanea el QR de llegada con la cámara.
                allow="camera"
                loading={resaltado || escritorio ? 'eager' : 'lazy'}
                style={pantalla}
                className="block border-0 bg-white"
              />
            ) : (
              <p role="status" className="p-4 text-[13.5px] text-mut">
                {TEXTOS_DEMO.cargando}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
