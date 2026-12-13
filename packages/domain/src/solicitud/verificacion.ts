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
  /** Lo que se muestra: data URL en el mock; enlace que vence con la API (vacío si ya se borró). */
  miniatura: string
  /** Referencia a la foto en el almacén de archivos (con la API). */
  archivoId?: string | null
}

/**
 * Cómo quedó registrada la llegada:
 * - `qr` / `codigo`: confirmada en persona con el QR o el código de 4 dígitos del cliente;
 * - `sin_codigo`: no había nadie (ubicación + foto de fachada; el cliente recibe «¿No es así?»);
 * - `manual`: la registró el equipo con un motivo.
 */
export type MetodoLlegada = 'qr' | 'codigo' | 'sin_codigo' | 'manual'

export interface Llegada {
  en: string
  recibidaEn: string
  ubicacion: RegistroUbicacion | null
  /** null solo cuando la registra el equipo a mano. */
  fotoFachada: FotoServicio | null
  /** `correcto` = confirmada en persona (QR o código). */
  codigo: 'correcto' | 'sin_codigo'
  confianza: 'alta' | 'media' | 'baja'
  /** Ausente en llegadas guardadas antes de que existiera el QR. */
  metodo?: MetodoLlegada
  /** Solo en llegadas registradas a mano por el equipo. */
  manual?: { motivo: string; por: Actor } | null
}

export interface Salida {
  en: string
  recibidaEn: string
  ubicacion: RegistroUbicacion | null
  cobroEfectivoCentavos: Centavos | null
}

export interface Verificacion {
  /**
   * Código de 4 dígitos para confirmar en persona. SECRETO: solo lo ve el cliente dueño
   * (vía `codigosDeLlegada`); en las lecturas del equipo, del personal y en la bitácora va enmascarado.
   */
  codigoLlegada: string
  /** Token del QR (32 hex). Mismo trato que `codigoLlegada`. */
  qrToken?: string
  /** QR o códigos equivocados desde la última asignación. */
  intentosFallidos?: number
  /** Al llegar al máximo de intentos se bloquea la confirmación en persona y se avisa al equipo. */
  bloqueada?: boolean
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

/** Qué clase de reclamo es. `repaso` y `dano` llevan fotos y plazo; `seguridad` lo abre la persona que se retira. */
export type TipoDisputa = 'general' | 'repaso' | 'dano' | 'perdida' | 'seguridad'

export type FormaResolucion = 'reparar' | 'reponer' | 'pagar' | 'repaso' | 'ninguna'

export interface Disputa {
  abiertaPor: Actor
  en: string
  motivo: 'no_llego' | 'incompleto' | 'dano' | 'cobro' | 'otro' | 'repaso' | 'perdida' | 'seguridad'
  detalle: string
  /** Si falta, es un reclamo general de antes. */
  tipo?: TipoDisputa
  /** Fotos del reclamo, del almacén de archivos. */
  fotos?: string[]
  /** Lo que el cliente calcula que costó el daño. */
  montoEstimadoCentavos?: number | null
  /** Hasta cuándo el equipo responde (horas de atención). Solo en repasos. */
  venceRespuesta?: string | null
  resolucion: {
    resultado: 'favor_cliente' | 'favor_proveedor' | 'parcial'
    nota: string
    por: Actor
    en: string
    /** Cómo se resolvió. */
    forma?: FormaResolucion
    /** Lo que Fixer cubre, con tope por servicio. */
    montoCubiertoCentavos?: number | null
    /** Si se programó un repaso, cuándo (el equipo crea esa visita sin costo). */
    repaso?: { fecha: string; turno: string } | null
  } | null
}

export const verificacionVacia = (codigoLlegada = ''): Verificacion => ({
  codigoLlegada,
  qrToken: '',
  intentosFallidos: 0,
  bloqueada: false,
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