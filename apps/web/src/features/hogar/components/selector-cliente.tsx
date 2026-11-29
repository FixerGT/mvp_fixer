'use client'

import type { Cliente } from '@fixer/domain'
import { useId } from 'react'
import { useConsulta } from '@/shared/lib/repositorio'
import { guardarClienteDemo, useClienteDemoGuardado } from '../hooks/use-cliente-demo'

/** Selector de demo: entra como uno de los clientes de ejemplo. */
export function SelectorCliente({ onElegido }: { onElegido?: (id: string) => void }) {
  const idCampo = useId()
  const guardado = useClienteDemoGuardado()
  const clientes = useConsulta('clientes-demo', (r) => r.listarClientes())

  if (!clientes?.length) return null

  const valor = guardado && clientes.some((c) => c.id === guardado) ? guardado : clientes[0]!.id

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-white px-3 py-2">
      <label htmlFor={idCampo} className="text-[13px] font-semibold text-mut">
        Entrar como
      </label>
      <select
        id={idCampo}
        value={valor}
        onChange={(e) => {
          guardarClienteDemo(e.target.value)
          onElegido?.(e.target.value)
        }}
        className="min-h-11 min-w-[12rem] flex-1 rounded-control border border-line bg-soft px-3 text-[13.5px] text-ink"
      >
        {clientes.map((c) => (
          <option key={c.id} value={c.id}>
            {etiquetaCliente(c)}
          </option>
        ))}
      </select>
    </div>
  )
}

function etiquetaCliente(c: Cliente) {
  const tel = c.telefono.replace(/(\d{4})(\d{4})/, '$1 $2')
  return `${c.nombre} · ${tel}`
}