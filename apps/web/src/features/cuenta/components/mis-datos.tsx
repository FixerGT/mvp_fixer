'use client'

import {
  DATOS_QUE_NO_PEDIMOS,
  INVENTARIO_DATOS,
  formatoTelefono,
  type DatoPersonal,
} from '@fixer/domain'
import { useState, type ReactNode } from 'react'
import { Boton } from '@/shared/ui/boton'
import { DATOS } from '../content/textos'
import { useCuentaActiva } from './zona-cliente'

export function MisDatos() {
  const { cliente, salir } = useCuentaActiva()
  const [saliendo, setSaliendo] = useState(false)

  return (
    <>
      <header className="mt-7">
        <h1 className="font-ui text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]">
          {DATOS.titulo}
        </h1>
        <p className="mt-1.5 text-[15px] text-mut">{DATOS.texto}</p>
      </header>

      <section
        aria-labelledby="titulo-cuenta"
        className="mt-6 rounded-card border border-line bg-white p-5"
      >
        <h2 id="titulo-cuenta" className="font-ui text-lg font-bold tracking-tight">
          {DATOS.cuenta}
        </h2>
        <dl className="mt-2 divide-y divide-line">
          <Fila termino={DATOS.nombre}>{cliente.nombre || '—'}</Fila>
          <Fila termino={DATOS.telefono}>
            <span className="tabular-nums">+502 {formatoTelefono(cliente.telefono)}</span>
          </Fila>
        </dl>
        <Boton
          variante="secundario"
          onClick={() => {
            setSaliendo(true)
            void salir()
          }}
          disabled={saliendo}
          aria-busy={saliendo}
          className="mt-4 w-full sm:w-auto"
        >
          {saliendo ? DATOS.saliendo : DATOS.salir}
        </Boton>
      </section>

      <ul className="mt-4 grid gap-3">
        {INVENTARIO_DATOS.map((d) => (
          <li key={d.id}>
            <TarjetaDato dato={d} />
          </li>
        ))}
      </ul>

      <section
        aria-labelledby="titulo-no-pedimos"
        className="mt-4 rounded-card border border-line bg-white p-5"
      >
        <h2 id="titulo-no-pedimos" className="font-ui text-lg font-bold tracking-tight">
          {DATOS.noPedimos}
        </h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {DATOS_QUE_NO_PEDIMOS.map((d) => (
            <li key={d} className="flex items-center gap-2 text-[15px] text-ink">
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0 text-coral-d"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <circle cx="12" cy="12" r="8.5" />
                <path d="M6 18L18 6" />
              </svg>
              {d}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

function TarjetaDato({ dato: d }: { dato: DatoPersonal }) {
  return (
    <article
      aria-labelledby={`dato-${d.id}`}
      className="rounded-card border border-line bg-white p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={`dato-${d.id}`} className="font-ui text-[17px] font-bold tracking-tight">
          {d.dato}
        </h2>
        {!d.obligatorio && (
          <span className="rounded-full bg-soft px-2.5 py-0.5 text-sm font-semibold text-mut">
            {DATOS.opcional}
          </span>
        )}
      </div>
      <dl className="mt-2 divide-y divide-line">
        <Fila termino={DATOS.paraQue}>{d.paraQue}</Fila>
        <Fila termino={DATOS.quienLoVe}>{d.quienLoVe}</Fila>
        <Fila termino={DATOS.donde}>{d.dondeSeGuarda}</Fila>
        <Fila termino={DATOS.cuantoTiempo}>
          {d.cuantoTiempo}
          {d.pendiente && (
            <span className="ml-2 inline-block rounded-full bg-sol-l px-2.5 py-0.5 text-sm font-semibold text-sol-d">
              {DATOS.plazoPorConfirmar}
            </span>
          )}
        </Fila>
      </dl>
    </article>
  )
}

function Fila({ termino, children }: { termino: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2.5 last:pb-0 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <dt className="text-sm font-semibold text-mut">{termino}</dt>
      <dd className="text-[15px] text-ink">{children}</dd>
    </div>
  )
}
