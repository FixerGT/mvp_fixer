import type { Hogar, Propiedad } from '@fixer/domain'

/** Pantallas pre-D1 siguen el modelo plano Propiedad. */
export function hogarAPropiedad(h: Hogar): Propiedad {
  return {
    id: h.id,
    clienteId: h.clienteId,
    alias: h.alias,
    inmueble: {
      tipo: h.tipo,
      habitaciones: h.habitaciones,
      banos: h.banos,
      niveles: h.niveles,
      mascotas: h.mascotas,
      notas: '',
    },
    metrosCuadrados: null,
    municipioId: h.ubicacion.municipioId,
    zona: h.ubicacion.zona,
    direccion: h.privado.direccion,
    referencias: h.privado.referencias,
    creadaEn: h.creadaEn,
    actualizadaEn: h.actualizadaEn,
  }
}

export type BorradorPropiedad = Omit<Propiedad, 'creadaEn' | 'actualizadaEn'>

export function borradorPropiedadAHogar(
  p: BorradorPropiedad,
  fechas: { creadaEn: string; actualizadaEn: string },
): Hogar {
  return {
    id: p.id,
    clienteId: p.clienteId,
    alias: p.alias,
    tipo: p.inmueble.tipo,
    habitaciones: p.inmueble.habitaciones,
    banos: p.inmueble.banos,
    niveles: p.inmueble.niveles,
    mascotas: p.inmueble.mascotas,
    ubicacion: { municipioId: p.municipioId, zona: p.zona },
    privado: {
      direccion: p.direccion,
      referencias: p.referencias,
      acceso: { tipo: 'directo', instrucciones: '' },
      coordenadas: null,
      personasDeConfianza: [],
    },
    archivada: false,
    creadaEn: fechas.creadaEn,
    actualizadaEn: fechas.actualizadaEn,
  }
}