import type { Centavos } from '../util/dinero'
import type { Actor } from './tipos'

export interface RegistroUbicacion {
  lat: number
  lng: number
  precisionM: number
  distanciaM: number | null
}

export interface FotoServicio {
  id: string
  momento: 'fachada' | 'antes' | 'despues'
  tomadaEn: string
  tipoMime: 'image/jpeg' | 'image/webp'
  miniatura: string
}

export interface Llegada {
  en: string
  recibidaEn: string
  ubicacion: RegistroUbicacion | null
  fotoFachada: FotoServicio
  codigo: 'correcto' | 'sin_codigo'
  confianza: 'alta' | 'media' | 'baja'
}

export interface Salida {
  en: string
  recibidaEn: string
  ubicacion: RegistroUbicacion | null
  cobroEfectivoCentavos: Centavos | null
}

export interface Verificacion {
  codigoLlegada: string
  llegada: Llegada | null
  fotos: FotoServicio[]
  salida: Salida | null
  ventanaHasta: string | null
  confirmacion: {
    por: 'cliente' | 'automatica'
    en: string
    efectivoDeclaradoCentavos: Centavos | null
  } | null
}

export interface Disputa {
  abiertaPor: Actor
  en: string
  motivo: 'no_llego' | 'incompleto' | 'dano' | 'cobro' | 'otro'
  detalle: string
  resolucion: {
    resultado: 'favor_cliente' | 'favor_proveedor' | 'parcial'
    nota: string
    por: Actor
    en: string
  } | null
}

export const verificacionVacia = (codigoLlegada = ''): Verificacion => ({
  codigoLlegada,
  llegada: null,
  fotos: [],
  salida: null,
  ventanaHasta: null,
  confirmacion: null,
})

/** Confianza de llegada según distancia, código y precisión GPS. */
export function confianzaLlegada(
  distanciaM: number | null,
  codigo: 'correcto' | 'sin_codigo' | 'incorrecto',
  precisionM: number | null,
  tieneFoto: boolean,
): 'alta' | 'media' | 'baja' {
  if (codigo === 'correcto') return 'alta'
  if (
    distanciaM != null &&
    distanciaM <= 150 &&
    precisionM != null &&
    precisionM <= 100
  ) {
    return 'alta'
  }
  if (distanciaM != null && distanciaM <= 500) return 'media'
  if (distanciaM == null && tieneFoto) return 'media'
  return 'baja'
}

export function pendientesDeVencer(solicitudes: readonly { id: string; estado: string; verificacion: Verificacion }[], ahora: string) {
  return solicitudes.filter(
    (s) =>
      s.estado === 'finalizada' &&
      s.verificacion.ventanaHasta != null &&
      ahora > s.verificacion.ventanaHasta,
  )
}