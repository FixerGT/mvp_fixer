'use client'

import type { AccionInput, Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'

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

/**
 * QR y PIN de llegada. Solo los devuelve el repositorio al cliente, el día del servicio
 * y mientras está asignada; si no, null. undefined mientras se consultan.
 * Se vuelven a pedir cuando cambian los datos (p. ej. si se reasigna y se generan otros).
 */
export function useCodigosLlegada(token: string, activa: boolean) {
  return useConsulta(`llegada:${token}:${activa}`, (r) =>
    activa ? r.codigosDeLlegada(token) : Promise.resolve(null),
  )
}

/** Ejecuta una acción del cliente sobre la solicitud y guarda el error del repositorio, si lo hay. */
export function useAccionCliente(s: Solicitud) {
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function ejecutar(accion: AccionInput): Promise<boolean> {
    setEnviando(true)
    setError(null)
    // El enlace de seguimiento identifica al cliente: el repositorio pone el actor.
    const r = await repositorio().ejecutarPorToken(s.token, accion)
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
