import type { MunicipioId } from '../catalogo/municipios'
import type { AltaPorEquipo } from '../cliente/cuenta'
import type { VerificacionHogar } from './verificacion-hogar'

/** Cliente que recibe el servicio. Entra con su teléfono y un código: sin contraseña. */
export interface Cliente {
  id: string
  nombre: string
  telefono: string
  correo: string | null
  /** La cuenta la abrió el equipo durante una llamada. Falta en las que abre el propio cliente. */
  altaPorEquipo?: AltaPorEquipo | null
  /**
   * Cuándo aceptó el cliente el aviso de privacidad en su cuenta.
   * `null`: pendiente (cuenta abierta por el equipo; se le pide al entrar por primera vez).
   * Falta en las cuentas que abre el cliente: esas aceptan el aviso en cada solicitud.
   */
  privacidadAceptadaEn?: string | null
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
    /**
     * Pin de la casa en el mapa (opcional). Sigue la regla de la dirección exacta (`vistaHogar`):
     * lo ven el cliente, el equipo y la persona asignada desde el día anterior. Sirve para llegar
     * y para medir la distancia al marcar "Llegué".
     */
    coordenadas: { lat: number; lng: number } | null
    personasDeConfianza: PersonaConfianza[]
  }
  archivada: boolean
  creadaEn: string
  actualizadaEn: string
  /**
   * Que la casa existe y es del cliente, verificado una vez por el equipo.
   * Lo pone solo el repositorio; se pierde si cambia el municipio, la zona o la dirección.
   */
  verificacion?: VerificacionHogar | null
}

export type HogarSnapshot = Pick<
  Hogar,
  'tipo' | 'habitaciones' | 'banos' | 'niveles' | 'mascotas'
> & { municipioId: MunicipioId; zona: number | null }