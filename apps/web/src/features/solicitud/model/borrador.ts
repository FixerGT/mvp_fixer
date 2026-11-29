import {
  FECHA_RE,
  agregarExtra,
  cambiarBase,
  quitarExtra,
  nuevaSolicitudSchema,
  sumarDias,
  validarItems,
  type ItemSolicitud,
  type NuevaSolicitudInput,
  type ServicioCatalogo,
  type TurnoId,
} from '@fixer/domain'
import { MENSAJES_CAMPO } from '../content/textos'

export type QuienAbre = 'yo' | 'confianza' | 'nadie'

/** Lo que el cliente va llenando en el asistente de solicitud. */
export interface Borrador {
  hogarId: string
  items: ItemSolicitud[]
  fecha: string
  turno: TurnoId | ''
  metodoPago: 'transferencia' | 'tarjeta' | 'efectivo'
  quienAbre: QuienAbre
  personaConfianzaId: string
  aceptaPrivacidad: boolean
}

export type Paso = 1 | 2 | 3 | 4
export const PASOS: readonly Paso[] = [1, 2, 3, 4]

export type Errores = Record<string, string>

export function borradorVacio(): Borrador {
  return {
    hogarId: '',
    items: [],
    fecha: '',
    turno: '',
    metodoPago: 'transferencia',
    quienAbre: 'yo',
    personaConfianzaId: '',
    aceptaPrivacidad: false,
  }
}

export function fechaMinima(hoy: string): string {
  return sumarDias(hoy, 1)
}

export function servicioBaseId(items: ItemSolicitud[], catalogo: readonly ServicioCatalogo[]) {
  const mapa = new Map(catalogo.map((s) => [s.id, s]))
  return items.find((i) => mapa.get(i.servicioId)?.tipo === 'base')?.servicioId ?? ''
}

export function aEntrada(b: Borrador, idempotencyKey: string): NuevaSolicitudInput {
  return {
    idempotencyKey,
    hogarId: b.hogarId,
    items: b.items,
    fecha: b.fecha,
    turno: b.turno as NuevaSolicitudInput['turno'],
    metodoPago: b.metodoPago,
    aceptaPrivacidad: b.aceptaPrivacidad as true,
  }
}

export function mensajesDeError(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): Errores {
  const errores: Errores = {}
  for (const i of issues) {
    const clave = i.path.map(String).join('.')
    errores[clave] ??= MENSAJES_CAMPO[clave] ?? i.message
  }
  return errores
}

export function validar(b: Borrador, idempotencyKey: string, hoy: string, catalogo: readonly ServicioCatalogo[]): Errores {
  const errores: Errores = {}
  if (!b.hogarId) errores.hogarId = MENSAJES_CAMPO.hogarId ?? 'Elige una casa.'
  const itemsVal = validarItems(b.items, catalogo)
  if (!itemsVal.ok) errores.items = itemsVal.mensaje
  const r = nuevaSolicitudSchema.safeParse(aEntrada(b, idempotencyKey))
  Object.assign(errores, r.success ? {} : mensajesDeError(r.error.issues))
  if (!b.fecha) errores.fecha = MENSAJES_CAMPO.fechaVacia
  else if (FECHA_RE.test(b.fecha) && b.fecha < fechaMinima(hoy)) errores.fecha = MENSAJES_CAMPO.fechaPasada
  return errores
}

export const CAMPOS_POR_PASO: Record<Paso, readonly string[]> = {
  1: ['hogarId'],
  2: ['items'],
  3: ['fecha', 'turno', 'metodoPago'],
  4: ['aceptaPrivacidad'],
}

export function erroresDelPaso(errores: Errores, paso: Paso): Errores {
  const campos = CAMPOS_POR_PASO[paso]
  return Object.fromEntries(
    Object.entries(errores).filter(([k]) => campos.some((c) => k === c || k.startsWith(`${c}.`))),
  )
}

export function primerPasoConError(errores: Errores): Paso | null {
  return PASOS.find((p) => Object.keys(erroresDelPaso(errores, p)).length > 0) ?? null
}

export function idCampo(clave: string): string {
  return `campo-${clave.replace(/\./g, '-')}`
}

export { agregarExtra, cambiarBase, quitarExtra }