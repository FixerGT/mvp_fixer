import type { Cliente, Propiedad, Solicitud } from '@fixer/domain'

/** Clientes y propiedades de EJEMPLO (ficticios). Lo llena el frente "hogar". */
export function semillaHogar(_hoy: string, _solicitudes: Solicitud[]): { clientes: Cliente[]; propiedades: Propiedad[] } {
  return { clientes: [], propiedades: [] }
}
