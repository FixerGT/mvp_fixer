import type { MunicipioId, ServicioCatalogo, Solicitud } from '@fixer/domain'

/** Datos de contacto legacy en solicitud (solo si aún existen en datos viejos). */
export function clienteVista(s: Solicitud): { nombre: string; telefono: string } {
  return s.cliente ?? { nombre: 'Cliente', telefono: '' }
}

export function servicioBaseId(s: Solicitud, catalogo: readonly ServicioCatalogo[]): string {
  const mapa = new Map(catalogo.map((sv) => [sv.id, sv]))
  return (
    s.items.find((i) => mapa.get(i.servicioId)?.tipo === 'base')?.servicioId ?? s.servicioId ?? ''
  )
}

export function municipioSolicitud(s: Solicitud): MunicipioId {
  return s.municipioId ?? s.hogarSnapshot.municipioId
}

export function inmuebleVista(s: Solicitud) {
  return (
    s.inmueble ?? {
      tipo: s.hogarSnapshot.tipo,
      habitaciones: s.hogarSnapshot.habitaciones,
      banos: s.hogarSnapshot.banos,
      niveles: s.hogarSnapshot.niveles,
      mascotas: s.hogarSnapshot.mascotas,
      notas: '',
    }
  )
}