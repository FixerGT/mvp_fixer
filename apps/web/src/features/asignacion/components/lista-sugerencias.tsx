'use client'

import type { SugerenciaVisible } from '@fixer/data'
import { elegibleParaAsignar } from '@fixer/domain'
import { textoPuntaje } from '../model/sugerencias'
import { Motivos } from './motivos'

/**
 * Personas para asignar, en el orden del puntaje, con sus motivos. La primera apta lleva
 * «Sugerida». Se puede elegir a quien es apta o a quien solo le falta la disponibilidad
 * (el equipo lo habló con ella); zona, choque o inactiva quedan sin poder elegirse.
 */
export function ListaSugerencias({
  sugerencias,
  elegido,
  onElegir,
  nombre,
  limite,
}: {
  sugerencias: readonly SugerenciaVisible[]
  elegido: string | null
  onElegir: (id: string) => void
  /** `name` del grupo de radios (único por pantalla). */
  nombre: string
  /** Cuántas mostrar (las demás no aportan en un diálogo). */
  limite?: number
}) {
  const sugeridaId = sugerencias.find((x) => x.apta)?.proveedorId ?? null
  const visibles = limite ? sugerencias.slice(0, limite) : sugerencias
  if (visibles.length === 0) return <p className="text-mut">No hay nadie para esta zona.</p>
  return (
    <ul className="divide-y divide-line rounded-control border border-line">
      {visibles.map((x) => {
        const elegible = elegibleParaAsignar(x)
        return (
          <li key={x.proveedorId}>
            <label
              className={`flex items-start gap-3 px-3 py-2 ${elegible ? 'cursor-pointer hover:bg-soft' : 'cursor-not-allowed'} ${elegido === x.proveedorId ? 'bg-anil-l' : ''}`}
            >
              <input
                type="radio"
                name={nombre}
                value={x.proveedorId}
                checked={elegido === x.proveedorId}
                disabled={!elegible}
                onChange={() => onElegir(x.proveedorId)}
                className="mt-1 h-4 w-4 accent-anil"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className={`font-semibold ${elegible ? '' : 'text-mut'}`}>{x.nombre}</span>
                  {x.proveedorId === sugeridaId && (
                    <span className="rounded-full bg-anil px-2 py-0.5 text-[11px] font-semibold text-white">
                      Sugerida
                    </span>
                  )}
                  <span className="ml-auto text-[12px] text-mut tabular-nums">{textoPuntaje(x.puntaje)}</span>
                </span>
                <Motivos motivos={x.motivos} className="mt-1" />
              </span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}
