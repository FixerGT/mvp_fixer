'use client'

import type { CodigosLlegada, Solicitud } from '@fixer/domain'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta } from '@/shared/lib/repositorio'
import { actorCliente } from '../model/seguimiento'

/**
 * QR y código de llegada del cliente con sesión. Solo se piden con el servicio asignado;
 * el repositorio decide si es el día y si quien pide es el dueño (si no, null).
 * undefined mientras carga.
 */
export function useCodigosLlegada(s: Solicitud): CodigosLlegada | null | undefined {
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : null
  const pedir = clienteId !== null && s.estado === 'asignada' && !s.verificacion.bloqueada
  return useConsulta(
    pedir ? `codigos-llegada:${s.id}:${s.actualizadaEn}:${clienteId}` : `codigos-llegada:no:${s.id}`,
    (r) => (pedir ? r.codigosDeLlegada(s.id, actorCliente(s, clienteId)) : Promise.resolve(null)),
  )
}
