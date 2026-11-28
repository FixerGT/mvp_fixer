import type { TurnoId } from '../catalogo/turnos'
import type { Solicitud } from '../solicitud/tipos'

/**
 * Un proveedor no puede tener dos servicios en la misma fecha y turno.
 * Devuelve la solicitud con la que choca, o null.
 * En la fase 2, Postgres lo refuerza con una restricción EXCLUDE sobre (proveedor, fecha, turno).
 */
export function buscarChoque(
  proveedorId: string,
  fecha: string,
  turno: TurnoId,
  solicitudes: readonly Solicitud[],
  excluirId?: string,
): Solicitud | null {
  return (
    solicitudes.find(
      (s) =>
        s.id !== excluirId &&
        s.proveedorId === proveedorId &&
        s.estado !== 'cancelada' &&
        s.fecha === fecha &&
        s.turno === turno,
    ) ?? null
  )
}
