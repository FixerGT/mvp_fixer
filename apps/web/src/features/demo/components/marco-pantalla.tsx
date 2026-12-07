'use client'

import { useRef, type CSSProperties, type ReactNode } from 'react'
import { TEXTOS_DEMO } from '../content/textos'
import { useTamano } from '../hooks/use-medidas'
import type { Vista } from '../model/guion'
import { IconoRecargar } from './iconos'

/** Tamaño real de las pantallas dentro del marco; en escritorio se reducen para caber. */
const TELEFONO = { ancho: 390, alto: 844 }
const BISEL = 10

/** Laptop del equipo: pantalla 16:10, bisel con cámara, bisagra y base. Sin teclado dibujado. */
const LAPTOP = {
  ancho: 1280,
  alto: 800,
  arriba: 28,
  lados: 16,
  abajo: 22,
  bisagra: 8,
  base: 16,
  /** Cuánto sobresale la base a cada lado de la tapa. */
  ala: 32,
}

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
  /** En la toma se esconde el título y el botón de recargar: queda solo el aparato. */
  limpio?: boolean
}

interface MedidasTelefono {
  caja: CSSProperties
  pantalla: CSSProperties
}

function medirTelefono(area: { ancho: number; alto: number }): MedidasTelefono {
  const e = Math.max(
    0.2,
    Math.min(1, (area.ancho - 2 * BISEL) / TELEFONO.ancho, (area.alto - 2 * BISEL) / TELEFONO.alto),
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

interface MedidasLaptop {
  caja: CSSProperties
  pantalla: CSSProperties
  tapaAncho: number
  pantallaAncho: number
  pantallaAlto: number
}

function medirLaptop(area: { ancho: number; alto: number }): MedidasLaptop {
  const cromoAncho = 2 * LAPTOP.lados + 2 * LAPTOP.ala
  const cromoAlto = LAPTOP.arriba + LAPTOP.abajo + LAPTOP.bisagra + LAPTOP.base
  const e = Math.max(
    0.2,
    Math.min(
      1,
      Math.max(0, area.ancho - cromoAncho) / LAPTOP.ancho,
      Math.max(0, area.alto - cromoAlto) / LAPTOP.alto,
    ),
  )
  const pantallaAncho = LAPTOP.ancho * e
  const pantallaAlto = LAPTOP.alto * e
  return {
    caja: {
      width: pantallaAncho + 2 * LAPTOP.lados + 2 * LAPTOP.ala,
      height: pantallaAlto + cromoAlto,
    },
    pantalla: {
      width: LAPTOP.ancho,
      height: LAPTOP.alto,
      transform: `scale(${e})`,
      transformOrigin: '0 0',
    },
    tapaAncho: pantallaAncho + 2 * LAPTOP.lados,
    pantallaAncho,
    pantallaAlto,
  }
}

/**
 * La pantalla real de Fixer dentro de un teléfono (cliente y personal) o de un laptop
 * (equipo). Es la misma página que se abre fuera del recorrido, con la cuenta de la escena.
 */
export function MarcoPantalla({
  vista,
  url,
  clave,
  nombre,
  escritorio,
  alRecargar,
  limpio = false,
}: Props) {
  const area = useRef<HTMLDivElement>(null)
  const tamano = useTamano(area)
  const t = TEXTOS_DEMO.recorrido
  const titulo = t.pantalla(nombre)
  const esTelefono = vista === 'telefono'
  const conAparato = Boolean(escritorio && tamano)
  const telefono = conAparato && esTelefono && tamano ? medirTelefono(tamano) : null
  const laptop = conAparato && !esTelefono && tamano ? medirLaptop(tamano) : null
  const pantalla = telefono?.pantalla ?? laptop?.pantalla ?? { width: '100%', height: '100%' }

  const contenido = url ? (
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
  )

  return (
    <section
      aria-label={limpio ? titulo : undefined}
      aria-labelledby={limpio ? undefined : 'demo-marco'}
      className={`flex min-h-0 min-w-0 flex-1 flex-col ${limpio ? '' : 'gap-2'}`}
    >
      {!limpio && (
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
      )}

      <div ref={area} className="relative flex min-h-0 flex-1 items-center justify-center">
        {laptop ? (
          <Laptop medidas={laptop}>{contenido}</Laptop>
        ) : (
          <div
            style={telefono?.caja ?? { width: '100%', height: '100%' }}
            className={`demo-marco flex flex-col overflow-hidden ${
              telefono
                ? 'rounded-[34px] bg-ink p-[10px] shadow-float'
                : 'rounded-card border border-line bg-white'
            }`}
          >
            <div
              className={`relative min-h-0 flex-1 overflow-hidden bg-white ${telefono ? 'rounded-[24px]' : ''}`}
            >
              {contenido}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function Laptop({ medidas, children }: { medidas: MedidasLaptop; children: ReactNode }) {
  return (
    <div style={medidas.caja} className="demo-marco flex flex-col items-center shadow-float">
      <div
        className="relative box-border shrink-0 rounded-[20px] bg-ink"
        style={{
          width: medidas.tapaAncho,
          padding: `${LAPTOP.arriba}px ${LAPTOP.lados}px ${LAPTOP.abajo}px`,
        }}
      >
        <span
          aria-hidden
          className="absolute top-[10px] left-1/2 size-[7px] -translate-x-1/2 rounded-full bg-white/75"
        />
        <div
          className="overflow-hidden rounded-[8px] bg-white"
          style={{ width: medidas.pantallaAncho, height: medidas.pantallaAlto }}
        >
          {children}
        </div>
      </div>
      <div
        aria-hidden
        className="w-[18%] shrink-0 rounded-b-[6px] bg-ink"
        style={{ height: LAPTOP.bisagra }}
      />
      <div
        aria-hidden
        className="w-full shrink-0 rounded-b-[14px] bg-ink"
        style={{ height: LAPTOP.base }}
      />
    </div>
  )
}
