import {
  normalizarTelefono,
  type NuevaSolicitudPorEquipoInput,
  type ServicioCatalogo,
} from '@fixer/domain'
import {
  erroresDelPaso,
  validar,
  type Borrador,
  type Errores,
  type Paso,
} from '../../solicitud/model/borrador'

/**
 * Pasos del equipo al pedir por un cliente que llamó. Casa, servicio y fecha son los mismos
 * del asistente del cliente (mismas piezas y mismas validaciones); antes va «Cliente».
 */
export const PASOS_EQUIPO = ['cliente', 'casa', 'servicio', 'cuando', 'revisa'] as const
export type PasoEquipo = (typeof PASOS_EQUIPO)[number]

/** Paso equivalente del asistente del cliente (para validar y para «Tu solicitud»). */
export const PASO_ASISTENTE: Record<Exclude<PasoEquipo, 'cliente'>, Paso> = {
  casa: 1,
  servicio: 2,
  cuando: 3,
  revisa: 4,
}

export function pasoDesdeAsistente(p: Paso): PasoEquipo {
  return p === 1 ? 'casa' : p === 2 ? 'servicio' : p === 3 ? 'cuando' : 'revisa'
}

export function siguientePaso(p: PasoEquipo): PasoEquipo {
  return PASOS_EQUIPO[Math.min(PASOS_EQUIPO.indexOf(p) + 1, PASOS_EQUIPO.length - 1)]!
}

export function pasoAnterior(p: PasoEquipo): PasoEquipo {
  return PASOS_EQUIPO[Math.max(PASOS_EQUIPO.indexOf(p) - 1, 0)]!
}

/**
 * Mismas validaciones que el asistente del cliente, sin la casilla de privacidad:
 * esa la acepta el cliente en su cuenta, no el equipo.
 */
export function validarPorEquipo(
  b: Borrador,
  idempotencyKey: string,
  hoy: string,
  catalogo: readonly ServicioCatalogo[],
): Errores {
  const errores = validar({ ...b, aceptaPrivacidad: true }, idempotencyKey, hoy, catalogo)
  delete errores.aceptaPrivacidad
  return errores
}

export function erroresDePaso(errores: Errores, paso: PasoEquipo): Errores {
  return paso === 'cliente' ? {} : erroresDelPaso(errores, PASO_ASISTENTE[paso])
}

/** Primer paso con errores, en el orden del flujo. */
export function primerPasoConError(errores: Errores): PasoEquipo | null {
  return PASOS_EQUIPO.find((p) => Object.keys(erroresDePaso(errores, p)).length > 0) ?? null
}

export function aEntradaPorEquipo(
  b: Borrador,
  idempotencyKey: string,
  clienteId: string,
): NuevaSolicitudPorEquipoInput {
  return {
    idempotencyKey,
    clienteId,
    hogarId: b.hogarId,
    items: b.items,
    fecha: b.fecha,
    turno: b.turno as NuevaSolicitudPorEquipoInput['turno'],
    metodoPago: b.metodoPago,
  }
}

/**
 * Texto de búsqueda de clientes: si parece un teléfono ("5555 9876", "+502 5555-9876"), solo
 * los dígitos, como se guardan. Si no, el nombre tal cual.
 */
export function normalizarBusquedaCliente(texto: string): string {
  const t = texto.trim()
  return /^[\d\s+()-]+$/.test(t) ? normalizarTelefono(t) : t
}

/** Si la búsqueda era un teléfono, sirve para prellenar el alta del cliente nuevo. */
export function datosDesdeBusqueda(texto: string): { nombre: string; telefono: string } {
  const t = normalizarBusquedaCliente(texto)
  return /^\d+$/.test(t) ? { nombre: '', telefono: t } : { nombre: t, telefono: '' }
}
