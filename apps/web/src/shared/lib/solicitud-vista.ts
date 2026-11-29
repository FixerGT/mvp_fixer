import type { MunicipioId, Solicitud } from '@fixer/domain'

/** Datos de contacto que el mock rellena al leer; fallback para pantallas en transición. */
export function clienteVista(s: Solicitud): { nombre: string; telefono: string } {
  return s.cliente ?? { nombre: 'Cliente', telefono: '' }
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