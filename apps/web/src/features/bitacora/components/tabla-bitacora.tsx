'use client'

import { formatoFechaHora, type EventoBitacora } from '@fixer/domain'
import Link from 'next/link'
import { useCallback, useId, useState } from 'react'
import { claseCampo, claseEtiqueta } from '@/features/panel-shell/components/ui'
import { clienteDe, useMapaClientes } from '@/features/panel-shell/hooks/use-clientes'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { ETIQUETA_ENTIDAD, cambiosLegibles, etiquetaAccion, etiquetaActor } from '../model/cambios'
import { filtrarEventos, type FiltroEntidad } from '../model/filtro'
import { DetalleCambios, useNombres } from './cambios'

const OPCIONES: Array<{ valor: FiltroEntidad; texto: string }> = [
  { valor: 'todas', texto: 'Todo' },
  { valor: 'solicitud', texto: 'Solicitudes' },
  { valor: 'cliente', texto: 'Clientes' },
  { valor: 'proveedor', texto: 'Proveedores' },
  { valor: 'usuario', texto: 'Usuarios' },
  { valor: 'servicio', texto: 'Servicios' },
]

/** Bitácora completa, de solo lectura: la más reciente primero. */
export function TablaBitacora() {
  const eventos = useConsulta('bitacora', (r) => r.bitacora())
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const usuarios = useConsulta('usuarios', (r) => r.listarUsuarios())
  const nombres = useNombres()
  const clientes = useMapaClientes()
  const [entidad, setEntidad] = useState<FiltroEntidad>('todas')
  const [texto, setTexto] = useState('')
  const idEntidad = useId()
  const idTexto = useId()

  const nombreEntidad = useCallback(
    (ev: EventoBitacora): string => {
      switch (ev.entidad) {
        case 'solicitud':
          return solicitudes?.find((s) => s.id === ev.entidadId)?.codigo ?? ev.entidadId
        case 'proveedor':
          return nombres.proveedores[ev.entidadId] ?? ev.entidadId
        case 'usuario':
          return usuarios?.find((u) => u.id === ev.entidadId)?.nombre ?? ev.entidadId
        case 'servicio':
          return nombres.servicios[ev.entidadId] ?? ev.entidadId
        case 'cliente':
          return clienteDe(clientes, ev.entidadId)?.nombre ?? ev.entidadId
        default:
          return ev.entidadId
      }
    },
    [solicitudes, usuarios, nombres, clientes],
  )

  const visibles = eventos ? filtrarEventos(eventos, { entidad, texto }, nombreEntidad) : undefined

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-ui text-[20px] font-semibold tracking-normal">Bitácora</h1>
          <p className="mt-0.5 text-mut">
            Cada cambio queda registrado con quién, qué, cuándo y cómo estaba antes.{' '}
            <strong className="font-semibold text-ink">
              Nadie puede editar ni borrar estos registros.
            </strong>
          </p>
        </div>
      </div>

      <div role="search" className="mt-4 flex flex-wrap gap-3">
        <div className="w-full sm:w-44">
          <label htmlFor={idEntidad} className={claseEtiqueta}>
            Tipo
          </label>
          <select
            id={idEntidad}
            value={entidad}
            onChange={(e) => setEntidad(e.target.value as FiltroEntidad)}
            className={`${claseCampo} h-9 py-0`}
          >
            {OPCIONES.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.texto}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <label htmlFor={idTexto} className={claseEtiqueta}>
            Buscar
          </label>
          <input
            id={idTexto}
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Persona, acción o código"
            className={`${claseCampo} h-9`}
          />
        </div>
      </div>

      <p className="mt-3 text-[12.5px] text-mut" aria-live="polite">
        {visibles ? `${visibles.length} registros` : 'Cargando…'}
      </p>

      {visibles && (
        <div className="mt-2 rounded-card border border-line bg-white max-md:border-0 max-md:bg-transparent">
          <table className="w-full border-collapse text-left max-md:block">
            <caption className="sr-only">Registros de la bitácora, el más reciente primero</caption>
            <thead className="border-b border-line text-[12px] text-mut max-md:sr-only">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold whitespace-nowrap">
                  Cuándo
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Quién
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Qué
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Sobre
                </th>
              </tr>
            </thead>
            <tbody className="max-md:block max-md:space-y-3 max-md:px-1 max-md:py-1">
              {visibles.map((ev) => (
                <tr
                  key={ev.id}
                  className="border-b border-line align-top last:border-0 max-md:block max-md:rounded-card max-md:border max-md:border-line max-md:bg-white max-md:p-4 max-md:shadow-sm"
                >
                  <td className="px-4 py-2.5 whitespace-nowrap text-mut tabular-nums max-md:inline max-md:p-0 max-md:text-[12.5px]">
                    <time dateTime={ev.en}>{formatoFechaHora(ev.en)}</time>
                  </td>
                  <td className="px-4 py-2.5 max-md:inline max-md:p-0 max-md:text-[12.5px] max-md:text-mut">
                    <span aria-hidden className="md:hidden">
                      {' '}
                      ·{' '}
                    </span>
                    {etiquetaActor(ev.actor)}
                  </td>
                  <td className="px-4 py-2.5 max-md:block max-md:p-0 max-md:pt-1">
                    <span className="font-semibold">{etiquetaAccion(ev)}</span>
                    <DetalleCambios
                      cambios={cambiosLegibles(ev, nombres)}
                      creacion={ev.antes === null}
                    />
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap max-md:block max-md:p-0 max-md:pt-1">
                    <span className="text-mut">{ETIQUETA_ENTIDAD[ev.entidad]} </span>
                    {ev.entidad === 'solicitud' ? (
                      <Link
                        href={`/panel/solicitud/${ev.entidadId}`}
                        className="inline-flex min-h-11 items-center font-semibold text-anil underline-offset-2 hover:underline lg:min-h-0"
                      >
                        {nombreEntidad(ev)}
                      </Link>
                    ) : (
                      <span className="font-semibold">{nombreEntidad(ev)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibles.length === 0 && (
            <Vacio titulo="Sin registros" texto="No hay registros con ese filtro." />
          )}
        </div>
      )}
    </div>
  )
}
