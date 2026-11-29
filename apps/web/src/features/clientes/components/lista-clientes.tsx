'use client'

import { formatoTelefono } from '@fixer/domain'
import Link from 'next/link'
import { useId, useState } from 'react'
import { claseCampo, claseEtiqueta } from '@/features/panel-shell/components/ui'
import { useConsulta } from '@/shared/lib/repositorio'
import { filtrarClientes, resumenCliente } from '../model/clientes'

/** Clientes con cuenta: cuántas direcciones tienen, cuántas verificadas y cuántas solicitudes. */
export function ListaClientes() {
  const clientes = useConsulta('clientes', (r) => r.listarClientes())
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const [texto, setTexto] = useState('')
  const idBuscar = useId()
  const visibles = clientes ? filtrarClientes(clientes, texto) : undefined

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 lg:px-6">
      <h1 className="font-ui text-[20px] font-semibold tracking-normal">Clientes</h1>
      <p className="mt-0.5 text-mut">
        Quienes piden con su teléfono: sus direcciones, si están verificadas y sus solicitudes.
      </p>

      <div role="search" className="mt-4 max-w-sm">
        <label htmlFor={idBuscar} className={claseEtiqueta}>
          Buscar
        </label>
        <input
          id={idBuscar}
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Nombre o teléfono"
          className={`${claseCampo} h-9`}
        />
      </div>

      <p className="mt-3 text-[12.5px] text-mut" aria-live="polite">
        {visibles
          ? `${visibles.length} ${visibles.length === 1 ? 'cliente' : 'clientes'}`
          : 'Cargando…'}
      </p>

      {visibles && solicitudes && (
        <div className="mt-2 rounded-card border border-line bg-white">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Clientes</caption>
            <thead className="border-b border-line text-[12px] text-mut max-md:sr-only">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Nombre
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Teléfono
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Direcciones
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Solicitudes
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => {
                const r = resumenCliente(c, solicitudes)
                const sinVerificar = r.direcciones - r.verificadas
                return (
                  <tr
                    key={c.id}
                    className="border-b border-line align-top last:border-0 max-md:block max-md:px-4 max-md:py-3"
                  >
                    <td className="px-4 py-2.5 max-md:block max-md:p-0">
                      <Link
                        href={`/panel/clientes/${c.id}`}
                        className="font-semibold text-anil underline-offset-2 hover:underline"
                      >
                        {c.nombre || 'Sin nombre todavía'}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums max-md:inline max-md:p-0 max-md:text-mut">
                      {formatoTelefono(c.telefono)}
                    </td>
                    <td className="px-4 py-2.5 max-md:block max-md:p-0 max-md:pt-1">
                      {r.direcciones === 0 ? (
                        <span className="text-mut">Sin direcciones</span>
                      ) : (
                        <>
                          {r.direcciones} {r.direcciones === 1 ? 'dirección' : 'direcciones'}
                          <span className="text-mut">
                            {' · '}
                            {r.verificadas} {r.verificadas === 1 ? 'verificada' : 'verificadas'}
                          </span>
                          {sinVerificar > 0 && (
                            <span className="ml-1.5 rounded-full bg-sol-l px-2 py-0.5 text-[12px] font-semibold text-sol-d">
                              {sinVerificar} sin verificar
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums max-md:block max-md:p-0 max-md:pt-1">
                      {r.solicitudes} {r.solicitudes === 1 ? 'solicitud' : 'solicitudes'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {visibles.length === 0 && (
            <p className="p-4 text-mut">No hay clientes con esa búsqueda.</p>
          )}
        </div>
      )}
    </div>
  )
}
