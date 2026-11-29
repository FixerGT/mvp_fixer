import type { MunicipioId } from '../catalogo/municipios'

/** Cliente que recibe el servicio. En la demo se identifica por su teléfono. */
export interface Cliente {
  id: string
  nombre: string
  telefono: string
  correo: string | null
  /** Demo: hash SHA-256 de la contraseña; no se muestra en pantalla. */
  contrasenaHash: string
}

export type TipoInmueble = 'casa' | 'apartamento'

export interface PersonaConfianza {
  id: string
  nombre: string
  telefono: string
  relacion: 'empleada' | 'conserje' | 'familiar' | 'vecino' | 'otro'
}

/** "Mi hogar": cada lugar que el cliente registra para pedir limpiezas. */
export interface Hogar {
  id: string
  clienteId: string
  /** Nombre corto que pone el cliente: "Casa", "Apto de mamá". */
  alias: string
  tipo: TipoInmueble
  habitaciones: number
  banos: number
  niveles: number
  mascotas: boolean
  ubicacion: { municipioId: MunicipioId; zona: number | null }
  privado: {
    direccion: string
    referencias: string
    acceso: { tipo: 'directo' | 'garita' | 'recepcion'; instrucciones: string }
    /** Nunca se muestra en pantalla; solo para verificación de llegada. */
    coordenadas: { lat: number; lng: number } | null
    personasDeConfianza: PersonaConfianza[]
  }
  archivada: boolean
  creadaEn: string
  actualizadaEn: string
}

/** @deprecated Pantallas Mi hogar pre-D1; distinto de Hogar hasta migrar formularios. */
export interface Propiedad {
  id: string
  clienteId: string
  alias: string
  inmueble: import('../solicitud/tipos').InmuebleLegacy
  metrosCuadrados: number | null
  municipioId: import('../catalogo/municipios').MunicipioId
  zona: number | null
  direccion: string
  referencias: string
  creadaEn: string
  actualizadaEn: string
}

export type HogarSnapshot = Pick<
  Hogar,
  'tipo' | 'habitaciones' | 'banos' | 'niveles' | 'mascotas'
> & { municipioId: MunicipioId; zona: number | null }