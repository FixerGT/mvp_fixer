'use client'

import { formatoTelefono } from '@fixer/domain'
import Link from 'next/link'
import { useDeferredValue, useId, useState } from 'react'
import { Cargando, claseCampo, claseEtiqueta } from '@/features/panel-shell/components/ui'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { CLIENTES } from '../content/textos'

/** Directorio de clientes con búsqueda por nombre o teléfono. Cada fila abre su ficha. */
export function ListaClientes() {
  const [texto, setTexto] = useState('')
  const buscado = useDeferredValue(texto.trim())
  const clientes = useConsulta(`clientes:${buscado}`, (r) => r.buscarClientes(buscado || undefined))
  const idBuscar = useId()

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col overflow-y-auto px-4 py-4 lg:px-6">
      <h1 className="font-ui text-[20px] font-semibold tracking-normal">{CLIENTES.titulo}</h1>
      <p className="mt-0.5 text-mut">{CLIENTES.intro}</p>
      <div className="mt-4 max-w-md">
        <label htmlFor={idBuscar} className={claseEtiqueta}>
          {CLIENTES.buscar}
        </label>
        <input
          id={idBuscar}
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={CLIENTES.placeholder}
          autoComplete="off"
          className={claseCampo}
        />
      </div>
      {clientes === undefined ? (
        <Cargando />
      ) : clientes.length === 0 ? (
        <div className="mt-4 rounded-card border border-line bg-white">
          <Vacio titulo={buscado ? CLIENTES.sinResultados : CLIENTES.vacio} />
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-white" aria-live="polite">
          {clientes.map((c) => (
            <li key={c.id}>
              <Link
                href={`/panel/clientes/${c.id}`}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 hover:bg-anil-l/40"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{c.nombre}</span>
                  <span className="block text-[13px] text-mut tabular-nums">{formatoTelefono(c.telefono)}</span>
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-anil">{CLIENTES.verFicha}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
