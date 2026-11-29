import type { MunicipioId } from '../catalogo/municipios'
import type { Inmueble } from '../solicitud/tipos'

/** Cliente que recibe el servicio. En la demo se identifica por su teléfono. */
export interface Cliente {
  id: string
  nombre: string
  telefono: string
  correo: string | null
  /** Demo: hash SHA-256 de la contraseña; no se muestra en pantalla. */
  contrasenaHash: string
}

/** "Mi hogar": cada lugar que el cliente registra para pedir limpiezas. */
export interface Propiedad {
  id: string
  clienteId: string
  /** Nombre corto que pone el cliente: "Casa", "Apartamento de mamá". */
  alias: string
  inmueble: Inmueble
  /** Metros cuadrados aproximados; opcional. */
  metrosCuadrados: number | null
  municipioId: MunicipioId
  zona: number | null
  direccion: string
  referencias: string
  creadaEn: string
  actualizadaEn: string
}
