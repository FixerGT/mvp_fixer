import {
  ESTADOS,
  puede,
  type Actor,
  type Estado,
  type FixoConfig,
  type Solicitud,
  type TipoAccion,
} from '@fixer/domain'
import { comoLlego } from './llegada'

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
export function detallePasoVerificacion(
  s: Solicitud,
  estado: PasoLinea['estado'],
): string | null {
  const v = s.verificacion
  if (estado === 'en_curso' && v.llegada) {
    const m = v.llegada.metodo
    if (m === 'qr' || m === 'codigo' || m === 'manual') return comoLlego(m, v.llegada.codigo)
    if (v.llegada.codigo === 'correcto') return 'Confirmado en persona con el código'
    if (v.llegada.ubicacion) return 'Confirmado por ubicación'
    return 'Llegó con foto de fachada'
  }
  if (estado === 'finalizada' && v.salida) {
    const n = v.fotos.filter((f) => f.momento === 'despues').length
    return n > 0 ? `Fotos del trabajo (${n})` : 'Terminó la limpieza'
  }
  if (estado === 'cerrada' && v.confirmacion) {
    return v.confirmacion.por === 'automatica'
      ? 'Confirmado automáticamente'
      : 'Confirmaste que todo quedó bien'
  }
  return null
}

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
  'aceptar_cotizacion' | 'subir_comprobante' | 'confirmar_servicio' | 'evaluar' | 'elegir_oferta'
>
const PRIORIDAD: readonly AccionPrincipal[] = [
  'elegir_oferta',
  'confirmar_servicio',
  'aceptar_cotizacion',
  'subir_comprobante',
  'evaluar',
]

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

export function actorCliente(s: Solicitud, clienteId?: string): Actor {
  return {
    tipo: 'cliente',
    id: clienteId ?? s.clienteId,
    nombre: s.cliente?.nombre ?? 'Cliente',
  }
}

export function mensajeWhatsApp(codigo: string): string {
  return `Hola Fixer, sobre mi solicitud ${codigo}`
}

/** "184000" → "180 KB"; "2400000" → "2.3 MB". */
export function formatoTamano(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
