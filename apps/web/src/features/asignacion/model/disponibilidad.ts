import { buscarChoque, nombreMunicipio, type Proveedor, type Solicitud } from '@fixer/domain'
import { municipioSolicitud } from '../../../shared/lib/solicitud-vista'

export type Disponibilidad =
  | { tipo: 'asignado' }
  | { tipo: 'disponible' }
  | { tipo: 'ocupado'; codigo: string; solicitudId: string }
  | { tipo: 'fuera_de_zona'; municipio: string }
  | { tipo: 'inactivo' }

/**
 * Estado de una persona para la fecha y turno de la solicitud.
 * Usa la misma regla de choques del dominio que bloquea la asignación.
 */
export function disponibilidad(
  p: Proveedor,
  s: Solicitud,
  solicitudes: readonly Solicitud[],
): Disponibilidad {
  if (s.proveedorId === p.id) return { tipo: 'asignado' }
  if (!p.activo) return { tipo: 'inactivo' }
  const mun = municipioSolicitud(s)
  if (!p.municipios.includes(mun)) return { tipo: 'fuera_de_zona', municipio: nombreMunicipio(mun) }
  const choque = buscarChoque(p.id, s.fecha, s.turno, solicitudes, s.id)
  if (choque) return { tipo: 'ocupado', codigo: choque.codigo, solicitudId: choque.id }
  return { tipo: 'disponible' }
}

export function etiquetaDisponibilidad(d: Disponibilidad): string {
  switch (d.tipo) {
    case 'asignado':
      return 'Asignada aquí'
    case 'disponible':
      return 'Disponible'
    case 'ocupado':
      return `Ocupado · ${d.codigo}`
    case 'fuera_de_zona':
      return `No atiende ${d.municipio}`
    case 'inactivo':
      return 'Inactivo'
  }
}

const ORDEN: Record<Disponibilidad['tipo'], number> = {
  asignado: 0,
  disponible: 1,
  ocupado: 2,
  fuera_de_zona: 3,
  inactivo: 4,
}

/** Lista para elegir: primero quien puede ir, luego el resto con su motivo. */
export function opcionesAsignacion(
  proveedores: readonly Proveedor[],
  s: Solicitud,
  solicitudes: readonly Solicitud[],
): Array<{ proveedor: Proveedor; disp: Disponibilidad }> {
  return proveedores
    .map((proveedor) => ({ proveedor, disp: disponibilidad(proveedor, s, solicitudes) }))
    .sort(
      (a, b) =>
        ORDEN[a.disp.tipo] - ORDEN[b.disp.tipo] ||
        a.proveedor.nombre.localeCompare(b.proveedor.nombre),
    )
}
