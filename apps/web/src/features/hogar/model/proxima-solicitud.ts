import { type Solicitud } from '@fixer/domain'
import { porFechaYTurno } from '@/features/resumen/model/resumen'

const ORDEN_ESTADO: Solicitud['estado'][] = [
  'finalizada',
  'en_disputa',
  'en_curso',
  'asignada',
  'confirmada',
  'cotizada',
  'solicitada',
]

/** La solicitud más relevante para la tarjeta de Mi hogar. */
export function proximaSolicitudCliente(solicitudes: readonly Solicitud[]): Solicitud | null {
  const vivas = solicitudes.filter((s) => s.estado !== 'cerrada' && s.estado !== 'cancelada')
  for (const estado of ORDEN_ESTADO) {
    const candidatas = vivas.filter((s) => s.estado === estado).sort(porFechaYTurno)
    if (candidatas[0]) return candidatas[0]
  }
  return null
}