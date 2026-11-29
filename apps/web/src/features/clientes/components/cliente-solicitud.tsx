'use client'

import { formatoTelefono, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { Pendiente, Seccion } from '@/features/panel-shell/components/ui'
import { useConsulta } from '@/shared/lib/repositorio'
import { direccionesOrdenadas, resumenCliente } from '../model/clientes'
import { ChipVerificacion } from './verificacion'

/** El cliente de una solicitud: su cuenta, cuántos servicios lleva y sus direcciones. */
export function ClienteSolicitud({ s }: { s: Solicitud }) {
  const clienteId = s.clienteId
  const cliente = useConsulta(`cliente:${clienteId ?? 'ninguno'}`, (r) =>
    clienteId ? r.obtenerCliente(clienteId) : Promise.resolve(null),
  )
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())

  if (!clienteId)
    return (
      <Seccion id="cliente" titulo="Cliente">
        <Pendiente>Pidió sin cuenta, solo con su enlace de seguimiento.</Pendiente>
      </Seccion>
    )
  if (cliente === undefined || !solicitudes)
    return (
      <Seccion id="cliente" titulo="Cliente">
        <Pendiente>Cargando cliente…</Pendiente>
      </Seccion>
    )
  if (cliente === null)
    return (
      <Seccion id="cliente" titulo="Cliente">
        <Pendiente>No encontramos la cuenta de este cliente.</Pendiente>
      </Seccion>
    )

  const r = resumenCliente(cliente, solicitudes)
  const direcciones = direccionesOrdenadas(cliente).filter(
    (d) => d.activa || d.id === s.direccionId,
  )

  return (
    <Seccion
      id="cliente"
      titulo="Cliente"
      acciones={
        <Link
          href={`/panel/clientes/${cliente.id}`}
          className="text-[13px] font-semibold text-anil underline-offset-2 hover:underline"
        >
          Ver ficha<span className="sr-only"> de {cliente.nombre}</span>
        </Link>
      }
    >
      <p className="font-semibold">{cliente.nombre || 'Sin nombre todavía'}</p>
      <p className="text-mut tabular-nums">
        {formatoTelefono(cliente.telefono)} · {r.solicitudes}{' '}
        {r.solicitudes === 1 ? 'solicitud' : 'solicitudes'}
      </p>
      {direcciones.length > 0 && (
        <>
          <h3 className="mt-3 mb-1 font-ui text-[12.5px] font-semibold tracking-normal text-mut">
            Direcciones
          </h3>
          <ul className="space-y-1.5">
            {direcciones.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-medium">{d.alias}</span>
                <ChipVerificacion v={d.verificacion} />
                {d.id === s.direccionId && (
                  <span className="text-[12px] text-mut">· esta solicitud</span>
                )}
                {!d.activa && <span className="text-[12px] text-mut">· quitada</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </Seccion>
  )
}
