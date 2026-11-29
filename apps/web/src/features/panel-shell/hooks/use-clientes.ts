'use client'

import type { Cliente } from '@fixer/domain'
import { useMemo } from 'react'
import { useConsulta } from '@/shared/lib/repositorio'

/** Clientes guardados en el mock; sirve para nombre y teléfono sin campos legacy en la solicitud. */
export function useMapaClientes(): Map<string, Cliente> | null {
  const clientes = useConsulta('clientes-todos', (r) => r.buscarClientes())
  return useMemo(() => {
    if (!clientes) return null
    return new Map(clientes.map((c) => [c.id, c]))
  }, [clientes])
}

export function clienteDe(mapa: Map<string, Cliente> | null, clienteId: string): Cliente | null {
  return mapa?.get(clienteId) ?? null
}