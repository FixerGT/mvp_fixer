import {
  ESTADOS,
  puede,
  type Actor,
  type Estado,
  type FixoConfig,
  type Solicitud,
  type TipoAccion,
} from '@fixer/domain'

/** Los 7 pasos del flujo normal, en orden (sin "cancelada"). */
export const FLUJO = ESTADOS.filter((e) => e !== 'cancelada') as Exclude<Estado, 'cancelada'>[]

export interface PasoLinea {
  estado: Exclude<Estado, 'cancelada'>
  /** Ya se llegó a este paso. */
  alcanzado: boolean
  /** Es el paso en el que está la solicitud ahora. */
  actual: boolean
  /** Cuándo se llegó (ISO UTC), según el historial. */
  en: string | null
}

/**
 * Pasos de la línea de tiempo. Si la solicitud se canceló, quedan alcanzados los pasos
 * hasta el estado desde el que se canceló y ninguno es el actual.
 */
export function pasosLineaTiempo(s: Solicitud): PasoLinea[] {
  const cancelada = s.estado === 'cancelada'
  const hasta = cancelada ? (s.cancelacion?.desdeEstado ?? 'solicitada') : s.estado
  const indice = FLUJO.indexOf(hasta as PasoLinea['estado'])
  return FLUJO.map((estado, i) => ({
    estado,
    alcanzado: i <= indice,
    actual: !cancelada && i === indice,
    en: i <= indice ? (s.historial.findLast((h) => h.estado === estado)?.en ?? null) : null,
  }))
}

/** Acciones del cliente que llevan el botón principal. Solo una a la vez. */
export type AccionPrincipal = Extract<
  TipoAccion,
  'aceptar_cotizacion' | 'subir_comprobante' | 'evaluar'
>
const PRIORIDAD: readonly AccionPrincipal[] = ['aceptar_cotizacion', 'subir_comprobante', 'evaluar']

/**
 * Qué acción del cliente lleva el botón principal en este momento.
 * Pagar va antes que evaluar: si las dos están abiertas, evaluar queda como secundaria.
 */
export function accionPrincipal(s: Solicitud, config: FixoConfig): AccionPrincipal | null {
  return PRIORIDAD.find((t) => puede(s, t, 'cliente', config).ok) ?? null
}

/** "Rosa Méndez" → "Rosa". Al cliente solo se le muestra el nombre de pila. */
export function nombreDePila(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? ''
}

export function actorCliente(s: Solicitud): Actor {
  return { tipo: 'cliente', id: 'cliente-web', nombre: s.cliente?.nombre ?? 'Cliente' }
}

export function mensajeWhatsApp(codigo: string): string {
  return `Hola Fixer, sobre mi solicitud ${codigo}`
}

/** "184000" → "180 KB"; "2400000" → "2.3 MB". */
export function formatoTamano(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
