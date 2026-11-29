'use client'

import type { AccionInput, Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { actorCliente } from '../model/seguimiento'

/**
 * Solicitud del enlace privado y los catálogos que se muestran con ella.
 * Se actualiza sola cuando el equipo la cambia (también desde otra pestaña).
 * `solicitud`: undefined mientras carga, null si el token no existe.
 */
export function useSeguimiento(token: string) {
  const solicitud = useConsulta(`token:${token}`, (r) => r.obtenerPorToken(token))
  const servicios = useConsulta('servicios', (r) => r.listarServicios())
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  return { solicitud, servicios, proveedores }
}

/** Ejecuta una acción del cliente sobre la solicitud y guarda el error del repositorio, si lo hay. */
export function useAccionCliente(s: Solicitud) {
  const sesion = useSesion()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : s.clienteId

  async function ejecutar(accion: AccionInput): Promise<boolean> {
    setEnviando(true)
    setError(null)
    const r = await repositorio().ejecutar(s.id, accion, actorCliente(s, clienteId))
    setEnviando(false)
    if (r.ok) return true
    setError(
      r.error.codigo === 'DATOS_INVALIDOS'
        ? (Object.values(r.error.campos)[0] ?? r.error.mensaje)
        : r.error.mensaje,
    )
    return false
  }

  return { ejecutar, enviando, error, limpiarError: () => setError(null) }
}
