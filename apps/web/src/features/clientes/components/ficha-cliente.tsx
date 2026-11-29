'use client'

import {
  formatoFechaHora,
  formatoTelefono,
  nombreMunicipio,
  normalizarTelefono,
  turno,
  type Cliente,
  type Direccion,
} from '@fixer/domain'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { fechaCorta } from '@/features/bandeja/model/bandeja'
import { IconoAtras } from '@/features/panel-shell/components/iconos'
import { Cargando, EstadoChip, Pendiente, Seccion } from '@/features/panel-shell/components/ui'
import { nombreServicio, useServicios } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { direccionesOrdenadas, solicitudesDelCliente } from '../model/clientes'
import { ChipVerificacion, DetalleVerificacion } from './verificacion'

/** Ficha de un cliente. Lee el id en el cliente (cacheComponents + useParams en <Suspense>). */
export function FichaCliente() {
  const { id } = useParams<{ id: string }>()
  const cliente = useConsulta(`cliente:${id}`, (r) => r.obtenerCliente(id))

  if (cliente === undefined) return <Cargando texto="Cargando cliente…" />
  if (cliente === null)
    return (
      <div className="p-6">
        <h1 className="font-ui text-[18px] font-semibold tracking-normal">
          No encontramos este cliente
        </h1>
        <p className="mt-1 text-mut">Puede que la demo se haya reiniciado.</p>
        <Link
          href="/panel/clientes"
          className="mt-3 inline-block font-semibold text-anil underline"
        >
          Volver a clientes
        </Link>
      </div>
    )
  return <VistaFicha c={cliente} />
}

function VistaFicha({ c }: { c: Cliente }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-5 lg:px-6">
      <Link
        href="/panel/clientes"
        className="-ml-1 mb-1 inline-flex items-center gap-1 rounded-control px-1 text-[13px] font-semibold text-anil"
      >
        <IconoAtras width={16} height={16} />
        Clientes
      </Link>
      <h1 className="font-ui text-[20px] font-semibold tracking-normal">
        {c.nombre || 'Sin nombre todavía'}
      </h1>
      <p className="mt-0.5 text-mut">
        <a
          href={`tel:+502${normalizarTelefono(c.telefono)}`}
          className="tabular-nums underline-offset-2 hover:text-anil hover:underline"
        >
          {formatoTelefono(c.telefono)}
        </a>
        {' · '}Cliente desde <time dateTime={c.creadoEn}>{formatoFechaHora(c.creadoEn)}</time>
      </p>

      <div className="mt-4 space-y-4">
        <Seccion titulo="Direcciones">
          {c.direcciones.length === 0 ? (
            <Pendiente>Todavía no tiene direcciones guardadas.</Pendiente>
          ) : (
            <ul className="space-y-3">
              {direccionesOrdenadas(c).map((d) => (
                <li key={d.id}>
                  <TarjetaDireccion d={d} />
                </li>
              ))}
            </ul>
          )}
        </Seccion>
        <SolicitudesCliente clienteId={c.id} direcciones={c.direcciones} />
      </div>
    </div>
  )
}

function TarjetaDireccion({ d }: { d: Direccion }) {
  return (
    <div className={`rounded-control border border-line px-3 py-2.5 ${d.activa ? '' : 'bg-soft'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{d.alias}</span>
        {d.activa ? (
          <ChipVerificacion v={d.verificacion} />
        ) : (
          <span className="rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold text-mut">
            Quitada por el cliente
          </span>
        )}
      </div>
      <p className="mt-0.5">
        {d.direccion}
        <span className="text-mut">
          {' · '}
          {nombreMunicipio(d.municipioId)}
          {d.zona ? `, zona ${d.zona}` : ''}
        </span>
      </p>
      {d.referencias && <p className="text-mut">{d.referencias}</p>}
      {d.verificacion && (
        <div className="mt-1">
          <DetalleVerificacion v={d.verificacion} />
        </div>
      )}
    </div>
  )
}

function SolicitudesCliente({
  clienteId,
  direcciones,
}: {
  clienteId: string
  direcciones: Direccion[]
}) {
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const servicios = useServicios()
  const lista = solicitudes ? solicitudesDelCliente(solicitudes, clienteId) : undefined

  return (
    <Seccion titulo="Solicitudes">
      {!lista ? (
        <Pendiente>Cargando…</Pendiente>
      ) : lista.length === 0 ? (
        <Pendiente>Todavía no tiene solicitudes.</Pendiente>
      ) : (
        <ul className="divide-y divide-line">
          {lista.map((s) => {
            const alias = direcciones.find((d) => d.id === s.direccionId)?.alias
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <Link
                  href={`/panel/solicitud/${s.id}`}
                  className="font-semibold text-anil tabular-nums underline-offset-2 hover:underline"
                >
                  {s.codigo}
                </Link>
                <EstadoChip estado={s.estado} />
                <span className="min-w-0">
                  {nombreServicio(s.servicioId, servicios)}
                  <span className="text-mut">
                    {' · '}
                    {fechaCorta(s.fecha)} · {turno(s.turno).nombre}
                    {alias ? ` · ${alias}` : ''}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Seccion>
  )
}
