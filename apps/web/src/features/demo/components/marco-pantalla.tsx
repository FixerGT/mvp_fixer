'use client'

import { useRef, type CSSProperties } from 'react'
import { TEXTOS_DEMO } from '../content/textos'
import { useTamano } from '../hooks/use-medidas'
import type { Vista } from '../model/guion'
import { IconoRecargar } from './iconos'

/** Tamaño real de las pantallas dentro del marco; en escritorio se reducen para caber. */
const TELEFONO = { ancho: 390, alto: 844 }
const ANCHO_VENTANA = 1200
const BISEL = 10
const BARRA_NAVEGADOR = 28

interface Props {
  vista: Vista
  /** null mientras se prepara la pantalla de la escena. */
  url: string | null
  /** Cambia para volver a cargar la pantalla aunque la ruta sea la misma. */
  clave: string
  /** Quién la ve, para el título del marco. */
  nombre: string
  escritorio: boolean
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
      Math.min(
        1,
        (area.ancho - 2 * BISEL) / TELEFONO.ancho,
        (area.alto - 2 * BISEL) / TELEFONO.alto,
      ),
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
  const e = Math.max(0.2, Math.min(1, area.ancho / ANCHO_VENTANA))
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

/**
 * La pantalla real de Fixer dentro de un teléfono (cliente y personal) o de una ventana
 * (equipo). Es la misma página que se abre fuera del recorrido, con la cuenta de la escena.
 */
export function MarcoPantalla({ vista, url, clave, nombre, escritorio, alRecargar }: Props) {
  const area = useRef<HTMLDivElement>(null)
  const tamano = useTamano(area)
  const t = TEXTOS_DEMO.recorrido
  const titulo = t.pantalla(nombre)
  const esTelefono = vista === 'telefono'
  const { caja, pantalla } = medir(esTelefono, escritorio, tamano)
  const conAparato = escritorio && tamano

  const forma = !conAparato
    ? 'rounded-card border border-line bg-white'
    : esTelefono
      ? 'rounded-[34px] bg-ink p-[10px] shadow-float'
      : 'rounded-card border border-line bg-white shadow-float'

  return (
    <section aria-labelledby="demo-marco" className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      <div className="flex min-h-9 items-center gap-2">
        <h3 id="demo-marco" className="font-ui text-[14px] font-semibold text-anil">
          {titulo}
        </h3>
        <button
          type="button"
          onClick={alRecargar}
          aria-label={t.recargar}
          title={t.recargar}
          className="ml-auto grid size-10 shrink-0 place-items-center rounded-full text-mut transition-colors hover:bg-anil-l hover:text-anil"
        >
          <IconoRecargar />
        </button>
      </div>

      <div ref={area} className="relative flex min-h-0 flex-1 items-center justify-center">
        <div style={caja} className={`demo-marco flex flex-col overflow-hidden ${forma}`}>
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
                key={clave}
                src={url}
                title={titulo}
                // El personal escanea el QR de llegada con la cámara y comparte su ubicación en camino.
                allow="camera; geolocation"
                style={pantalla}
                className="block border-0 bg-white"
              />
            ) : (
              <p role="status" className="p-4 text-[14px] text-mut">
                {t.preparando}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
