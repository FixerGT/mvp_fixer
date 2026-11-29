'use client'

import type { Cliente } from '@fixer/domain'
import { useEffect } from 'react'
import { useConsulta } from '@/shared/lib/repositorio'
import { sesionCliente, useSesionCliente } from '@/shared/lib/sesion'

export interface Cuenta {
  /** Token de la sesión. undefined antes de hidratar; null si no hay sesión. */
  token: string | null | undefined
  /** Cliente de la sesión. undefined mientras carga; null si no hay sesión o venció. */
  cliente: Cliente | null | undefined
}

/**
 * Cuenta del cliente que entró en este navegador. Si la sesión guardada ya no sirve
 * (venció o se reinició la demo), se borra para que vuelva a entrar.
 */
export function useCuenta(): Cuenta {
  const token = useSesionCliente()
  const consultado = useConsulta(`sesion-cliente:${token ?? ''}`, (r) =>
    token ? r.clienteDeSesion(token) : Promise.resolve(null),
  )
  const cliente = token === undefined ? undefined : token === null ? null : consultado

  useEffect(() => {
    if (token && consultado === null) sesionCliente.borrar()
  }, [token, consultado])

  return { token, cliente }
}
