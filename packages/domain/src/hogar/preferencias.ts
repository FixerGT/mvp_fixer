import { z } from 'zod'
import type { ServicioCatalogo } from '../catalogo/servicios'
import { TURNO_IDS, type TurnoId } from '../catalogo/turnos'
import { validarItems } from '../solicitud/carrito'
import type { ItemSolicitud, MetodoPago, Solicitud } from '../solicitud/tipos'

/**
 * «Limpieza de siempre» de cada casa: servicio, extras, turno, forma de pago y notas por defecto.
 * El asistente arranca con esto y solo pide lo que falta (la fecha). Es del cliente: el equipo
 * no la cambia.
 */
export interface PreferenciaHogar {
  hogarId: string
  clienteId: string
  items: ItemSolicitud[]
  turno: TurnoId
  metodoPago: MetodoPago
  notas: string
  actualizadaEn: string
}

export const preferenciaHogarSchema = z.object({
  items: z
    .array(z.object({ servicioId: z.string().min(1).max(64), cantidad: z.number().int().min(1).max(9) }))
    .min(1)
    .max(7),
  turno: z.enum(TURNO_IDS),
  metodoPago: z.enum(['transferencia', 'tarjeta', 'efectivo']),
  notas: z.string().trim().max(300).default(''),
})
export type PreferenciaHogarInput = z.input<typeof preferenciaHogarSchema>

export function validarPreferencia(
  input: unknown,
  catalogo: readonly ServicioCatalogo[],
): { ok: true; data: z.output<typeof preferenciaHogarSchema> } | { ok: false; mensaje: string } {
  const p = preferenciaHogarSchema.safeParse(input)
  if (!p.success) return { ok: false, mensaje: 'Revisa la limpieza de siempre.' }
  const v = validarItems(p.data.items, catalogo)
  if (!v.ok) return { ok: false, mensaje: v.mensaje }
  return { ok: true, data: p.data }
}

/** La limpieza de siempre a partir de una solicitud (para guardarla al pedir). */
export function preferenciaDesdeSolicitud(
  s: Pick<Solicitud, 'items' | 'turno' | 'metodoPago' | 'notas'>,
): PreferenciaHogarInput {
  return {
    items: s.items.map((i) => ({ ...i })),
    turno: s.turno,
    metodoPago: s.metodoPago,
    notas: s.notas ?? '',
  }
}

/**
 * Lo que sirve hoy de la limpieza de siempre: quita servicios que ya no están activos.
 * Si se cae el servicio base, no hay nada que prellenar (devuelve null).
 */
export function preferenciaVigente(
  p: PreferenciaHogar,
  catalogo: readonly ServicioCatalogo[],
): PreferenciaHogar | null {
  const activos = new Map(catalogo.filter((s) => s.activo).map((s) => [s.id, s]))
  const items = p.items.filter((i) => activos.has(i.servicioId))
  if (!items.some((i) => activos.get(i.servicioId)?.tipo === 'base')) return null
  return { ...p, items }
}
