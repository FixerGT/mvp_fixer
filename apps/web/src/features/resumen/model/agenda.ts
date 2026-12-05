import type { Proveedor, Solicitud } from '@fixer/domain'
import { porFechaYTurno } from './resumen'

export interface ServiciosDeProveedora {
  proveedor: Proveedor
  servicios: Solicitud[]
}

/**
 * Lo que cada proveedora tiene hoy (fecha de servicio = hoy en Guatemala).
 * Solo salen quienes tienen algo; las canceladas no cuentan.
 */
export function equipoHoy(
  solicitudes: readonly Solicitud[],
  proveedores: readonly Proveedor[],
  hoy: string,
): ServiciosDeProveedora[] {
  return proveedores
    .map((proveedor) => ({
      proveedor,
      servicios: solicitudes
        .filter(
          (s) => s.proveedorId === proveedor.id && s.fecha === hoy && s.estado !== 'cancelada',
        )
        .sort(porFechaYTurno),
    }))
    .filter((g) => g.servicios.length > 0)
}

export interface DiaDeAgenda {
  fecha: string
  servicios: Solicitud[]
}

/**
 * Agenda de una proveedora: hoy y los días que siguen, agrupada por fecha.
 * Un servicio en curso se muestra aunque su fecha ya haya pasado, porque sigue abierto.
 */
export function agendaProveedora(
  solicitudes: readonly Solicitud[],
  proveedorId: string,
  hoy: string,
): DiaDeAgenda[] {
  const dias = new Map<string, Solicitud[]>()
  const propios = solicitudes
    .filter(
      (s) =>
        s.proveedorId === proveedorId &&
        s.estado !== 'cancelada' &&
        (s.fecha >= hoy || s.estado === 'en_curso'),
    )
    .sort(porFechaYTurno)
  for (const s of propios) {
    const lista = dias.get(s.fecha) ?? []
    lista.push(s)
    dias.set(s.fecha, lista)
  }
  return [...dias].map(([fecha, servicios]) => ({ fecha, servicios }))
}
