'use client'

import {
  ETIQUETA_ESTADO,
  etiquetaTurno,
  formatoFechaServicio,
  hoyEnGuatemala,
  type Direccion,
  type Solicitud,
} from '@fixer/domain'
import Link from 'next/link'
import { useState } from 'react'
import { useConsulta } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'
import { SOLICITUDES } from '../content/textos'
import { textoLugar } from '../model/direccion'
import { useCuentaActiva } from './zona-cliente'

export function MisSolicitudes() {
  const { token, cliente } = useCuentaActiva()
  const solicitudes = useConsulta(`mis-solicitudes:${token}`, (r) => r.misSolicitudes(token))
  const servicios = useConsulta('servicios', (r) => r.listarServicios())
  const [hoy] = useState(() => hoyEnGuatemala())

  return (
    <>
      <header className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-ui text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]">
          {SOLICITUDES.titulo}
        </h1>
        <Link href="/solicitar" className={claseBoton('principal', 'w-full sm:w-auto')}>
          {SOLICITUDES.pedir}
        </Link>
      </header>

      {solicitudes === undefined ? (
        <div className="mt-6 grid gap-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-28 rounded-card bg-soft" />
          ))}
        </div>
      ) : solicitudes.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-white p-6 text-center">
          <p className="text-[17px] font-semibold text-ink">{SOLICITUDES.vacio}</p>
          <p className="mt-1 text-[15px] text-mut">{SOLICITUDES.vacioTexto}</p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3">
          {solicitudes.map((s) => (
            <li key={s.id}>
              <TarjetaSolicitud
                solicitud={s}
                nombreServicio={servicios?.find((x) => x.id === s.servicioId)?.nombre}
                direccion={cliente.direcciones.find((d) => d.id === s.direccionId)}
                esHoy={s.fecha === hoy}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function tonoEstado(s: Solicitud): string {
  if (s.estado === 'cancelada') return 'bg-coral-l text-coral-d'
  if (s.estado === 'finalizada' || s.estado === 'cerrada') return 'bg-ok-l text-ok'
  return 'bg-anil-l text-anil'
}

function TarjetaSolicitud({
  solicitud: s,
  nombreServicio,
  direccion,
  esHoy,
}: {
  solicitud: Solicitud
  nombreServicio: string | undefined
  /** Dirección guardada de la que salió, si sigue en la cuenta. */
  direccion: Direccion | undefined
  esHoy: boolean
}) {
  const activa = s.estado !== 'cancelada' && s.estado !== 'cerrada'
  return (
    <Link
      href={`/s/${s.token}`}
      className="group block rounded-card border border-line bg-white p-5 transition-[border-color,box-shadow] hover:border-anil/50 hover:shadow-[0_8px_24px_-16px_rgb(59_51_230/0.5)]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-[17px] font-bold text-ink">
          {nombreServicio ?? 'Limpieza'}
          <span className="ml-2 text-sm font-semibold tabular-nums text-mut">{s.codigo}</span>
        </p>
        <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {esHoy && activa && (
            <span className="rounded-full bg-sol-l px-2.5 py-0.5 text-sm font-bold text-sol-d">
              Hoy
            </span>
          )}
          <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${tonoEstado(s)}`}>
            {ETIQUETA_ESTADO[s.estado]}
          </span>
        </span>
      </div>
      <p className="mt-2 text-[15px] text-ink first-letter:uppercase">
        {formatoFechaServicio(s.fecha)}
      </p>
      <p className="text-sm tabular-nums text-mut">{etiquetaTurno(s.turno)}</p>
      <p className="mt-2 text-[15px] text-ink">
        {direccion && <span className="font-semibold">{direccion.alias} · </span>}
        {s.direccion}
      </p>
      <p className="text-sm text-mut">{textoLugar(s)}</p>
      <p className="mt-3 inline-flex items-center gap-1 text-[15px] font-semibold text-anil group-hover:underline">
        {SOLICITUDES.ver}
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 6l6 6-6 6" />
        </svg>
      </p>
    </Link>
  )
}
