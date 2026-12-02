'use client'

import {
  formatoFechaServicio,
  formatoQ,
  reciboDe,
  resumen,
  rutaReciboCliente,
  rutaServicioCliente,
  turno,
  type Proveedor,
  type ServicioCatalogo,
  type Solicitud,
} from '@fixer/domain'
import Link from 'next/link'
import { useState } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { EstadoChip } from '@/features/panel-shell/components/ui'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { HISTORIAL } from '../content/textos'
import {
  ETIQUETA_FILTRO,
  FILTRO_INICIAL,
  agruparPorCasa,
  filtrarHistorial,
  type FiltroEstado,
} from '../model/historial'

function Cargando() {
  return (
    <p className="p-6 text-mut" aria-busy="true">
      {HISTORIAL.cargando}
    </p>
  )
}

/** Historial de servicios por casa, con filtros sencillos y acceso a cada recibo. */
export function Historial() {
  const enCliente = useEnCliente()
  const sesion = useSesion()
  if (!enCliente || sesion?.tipo !== 'cliente') return <Cargando />
  return <Contenido clienteId={sesion.id} />
}

function Contenido({ clienteId }: { clienteId: string }) {
  const [filtro, setFiltro] = useState(FILTRO_INICIAL)
  const hogares = useConsulta(`hogares:${clienteId}`, (r) => r.listarHogares(clienteId))
  const solicitudes = useConsulta(`solicitudes-cliente:${clienteId}`, (r) => r.listarSolicitudesDeCliente(clienteId))
  const servicios = useConsulta('servicios', (r) => r.listarServicios())
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  if (!hogares || !solicitudes || !servicios || !proveedores) return <Cargando />

  const grupos = agruparPorCasa(filtrarHistorial(solicitudes, filtro), hogares)

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 font-ui md:py-12">
      <h1 className="font-head text-[28px] font-bold text-ink md:text-[32px]">{HISTORIAL.titulo}</h1>

      <div className="mt-6 flex flex-wrap items-end gap-4">
        {hogares.length > 1 && (
          <div>
            <label htmlFor="filtro-casa" className="block text-[15px] font-semibold">
              {HISTORIAL.casa}
            </label>
            <select
              id="filtro-casa"
              value={filtro.hogarId}
              onChange={(e) => setFiltro((f) => ({ ...f, hogarId: e.target.value }))}
              className="mt-1.5 min-h-11 rounded-control border border-line bg-white px-3 text-base focus:border-anil"
            >
              <option value="todas">{HISTORIAL.todas}</option>
              {hogares.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.alias}
                </option>
              ))}
            </select>
          </div>
        )}
        <fieldset>
          <legend className="text-[15px] font-semibold">{HISTORIAL.estado}</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {(Object.keys(ETIQUETA_FILTRO) as FiltroEstado[]).map((e) => (
              <label
                key={e}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-soft px-4 text-[14px] font-semibold text-mut has-[:checked]:bg-anil has-[:checked]:text-white has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-coral"
              >
                <input
                  type="radio"
                  name="filtro-estado"
                  className="sr-only"
                  checked={filtro.estado === e}
                  onChange={() => setFiltro((f) => ({ ...f, estado: e }))}
                />
                {ETIQUETA_FILTRO[e]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {grupos.length === 0 ? (
        <div className="mt-8">
          <Vacio titulo={HISTORIAL.vacio} texto={HISTORIAL.vacioTexto} />
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {grupos.map((g) => (
            <section key={g.hogarId} aria-labelledby={`casa-${g.hogarId}`}>
              <h2 id={`casa-${g.hogarId}`} className="font-ui text-[18px] font-semibold">
                {g.nombre}
              </h2>
              <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-white">
                {g.solicitudes.map((s) => (
                  <FilaHistorial key={s.id} s={s} servicios={servicios} proveedores={proveedores} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  )
}

function FilaHistorial({
  s,
  servicios,
  proveedores,
}: {
  s: Solicitud
  servicios: ServicioCatalogo[]
  proveedores: Proveedor[]
}) {
  const nombre = resumen(s.items, servicios, s.hogarSnapshot).lineas.find((l) => l.tipo === 'base')?.nombre
  const persona = s.proveedorId ? proveedores.find((p) => p.id === s.proveedorId) : undefined
  const recibo = reciboDe(s, servicios, persona?.nombre ?? null)
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="font-semibold text-ink">
          <span className="first-letter:uppercase">{formatoFechaServicio(s.fecha)}</span>
          <span className="font-normal text-mut"> · {turno(s.turno).nombre}</span>
        </p>
        <p className="text-[14px] text-mut">
          <span className="tabular-nums">{s.codigo}</span>
          {nombre && <> · {nombre}</>}
          {recibo && <> · <span className="font-semibold text-ink tabular-nums">{formatoQ(recibo.totalCentavos)}</span></>}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <EstadoChip estado={s.estado} />
        <Link
          href={recibo ? rutaReciboCliente(s.id) : rutaServicioCliente(s.id)}
          className="inline-flex min-h-11 items-center text-[14px] font-semibold text-anil underline underline-offset-4"
          aria-label={`${recibo ? HISTORIAL.verRecibo : HISTORIAL.verDetalle} de ${s.codigo}`}
        >
          {recibo ? HISTORIAL.verRecibo : HISTORIAL.verDetalle}
        </Link>
      </div>
    </li>
  )
}
