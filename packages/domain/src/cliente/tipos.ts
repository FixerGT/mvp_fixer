import type { MunicipioId } from '../catalogo/municipios'
import type { Inmueble, VerificacionDireccion } from '../solicitud/tipos'

/** Dirección guardada del cliente ("Casa", "Oficina", "Casa de mamá"). */
export interface Direccion {
  id: string
  alias: string
  municipioId: MunicipioId
  zona: number | null
  direccion: string
  referencias: string
  inmueble: Inmueble
  /** null = sin verificar. La verifica el equipo (llamada, foto por WhatsApp o servicio previo). */
  verificacion: VerificacionDireccion | null
  creadaEn: string
  /** Quitar una dirección no la borra del historial: solo deja de mostrarse. */
  activa: boolean
}

/**
 * Cuenta del cliente. Se identifica con su teléfono y un código de un solo uso
 * (por WhatsApp en la fase 2; en la demo se muestra en pantalla). Sin contraseñas.
 */
export interface Cliente {
  id: string
  nombre: string
  telefono: string
  creadoEn: string
  direcciones: Direccion[]
}

/** Código de acceso de un solo uso. Nunca se guarda en claro en la fase 2 (solo su hash). */
export interface CodigoAcceso {
  telefono: string
  codigo: string
  creadoEn: string
  expiraEn: string
  intentos: number
  usado: boolean
}

export interface Sesion {
  token: string
  clienteId: string
  creadaEn: string
  expiraEn: string
}

/** Reglas de acceso. Valores de plataforma, no de negocio. */
export const REGLAS_ACCESO = {
  digitosCodigo: 6,
  minutosValidezCodigo: 10,
  intentosMaximosCodigo: 5,
  /** Cuántos códigos se pueden pedir por teléfono por hora (contra abuso). */
  codigosPorHora: 3,
  diasSesion: 30,
} as const
