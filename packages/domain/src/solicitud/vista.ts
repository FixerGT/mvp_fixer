import type { Cliente } from '../hogar/tipos'
import type { ServicioCatalogo } from '../catalogo/servicios'
import type { Hogar } from '../hogar/tipos'
import type { Solicitud } from './tipos'

/** Rellena campos legacy para pantallas que aún no migran al modelo por hogar. */
export function solicitudConVistaLegacy(
  s: Solicitud,
  ctx: {
    cliente?: Cliente | null
    hogar?: Hogar | null
    servicios: readonly ServicioCatalogo[]
  },
): Solicitud {
  const base =
    s.items.find((i) => ctx.servicios.find((sv) => sv.id === i.servicioId && sv.tipo === 'base')) ??
    s.items[0]
  return {
    ...s,
    servicioId: base?.servicioId,
    municipioId: s.hogarSnapshot.municipioId,
    zona: s.hogarSnapshot.zona,
    direccion: ctx.hogar?.privado.direccion ?? '',
    referencias: ctx.hogar?.privado.referencias ?? '',
    inmueble: {
      tipo: s.hogarSnapshot.tipo,
      habitaciones: s.hogarSnapshot.habitaciones,
      banos: s.hogarSnapshot.banos,
      niveles: s.hogarSnapshot.niveles,
      mascotas: s.hogarSnapshot.mascotas,
      notas: '',
    },
    cliente: ctx.cliente
      ? { nombre: ctx.cliente.nombre, telefono: ctx.cliente.telefono }
      : s.cliente,
  }
}