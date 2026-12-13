import {
  FECHA_RE,
  FIXO_CONFIG,
  normalizarPedido,
  agregarExtra,
  cambiarBase,
  quitarExtra,
  nuevaSolicitudSchema,
  sumarDias,
  validarItems,
  type Frecuencia,
  type ItemSolicitud,
  type ModoPedido,
  type PreferenciaHogar,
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
  metodoPago: 'tarjeta'
  quienAbre: QuienAbre
  personaConfianzaId: string
  /** Pide el patio (hasta 20 m²) como adicional. */
  patio: boolean
  /** Esencial: 1 persona en jornada o 2 personas en medio turno. '' = una persona. */
  modalidad: '' | 'una_persona' | 'dos_personas'
  aceptaPrivacidad: boolean
  /** '' = el modo predeterminado que decidió Edgar. */
  modo: ModoPedido | ''
  /** «Fixer elige»: la persona que el cliente prefiere (una favorita). */
  personaPreferidaId: string
  /** «Con ofertas»: precio sugerido en quetzales, como lo escribe el cliente. */
  precioSugerido: string
  notas: string
  /** '' = solo esta vez. */
  frecuencia: Frecuencia | ''
  /** Guardar servicio, extras, turno y notas como la limpieza de siempre de la casa. */
  guardarComoSiempre: boolean
  /** Se llenó con la limpieza de siempre: del paso 1 se salta a la fecha. */
  desdePreferencia: boolean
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
    metodoPago: 'tarjeta',
    quienAbre: 'yo',
    personaConfianzaId: '',
    patio: false,
    modalidad: '',
    aceptaPrivacidad: false,
    modo: '',
    personaPreferidaId: '',
    precioSugerido: '',
    notas: '',
    frecuencia: '',
    guardarComoSiempre: false,
    desdePreferencia: false,
  }
}

/** Llena el borrador con la limpieza de siempre de la casa (si no se eligió nada todavía). */
export function conPreferencia(b: Borrador, p: PreferenciaHogar | null): Borrador {
  if (!p || b.items.length > 0) return b
  return {
    ...b,
    items: p.items.map((i) => ({ ...i })),
    turno: p.turno,
    metodoPago: 'tarjeta',
    notas: p.notas,
    desdePreferencia: true,
  }
}

/** "350" o "350.50" → centavos. null si está vacío; NaN si no es un número. */
export function centavosDeTexto(texto: string): number | null {
  const t = texto.trim().replace(/^Q\s*/i, '').replace(',', '.')
  if (!t) return null
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : Number.NaN
}

export function fechaMinima(hoy: string): string {
  return sumarDias(hoy, 1)
}

export function servicioBaseId(items: ItemSolicitud[], catalogo: readonly ServicioCatalogo[]) {
  const mapa = new Map(catalogo.map((s) => [s.id, s]))
  return items.find((i) => mapa.get(i.servicioId)?.tipo === 'base')?.servicioId ?? ''
}

/** Esencial con 1 persona es jornada completa: ahí no se elige turno. */
export function esJornada(b: Borrador): boolean {
  return b.items.some((i) => i.servicioId === 'esencial') && b.modalidad !== 'dos_personas'
}

export function turnoEfectivo(b: Borrador): Borrador['turno'] {
  return esJornada(b) ? 'jornada' : b.turno === 'jornada' ? '' : b.turno
}

export function aEntrada(b: Borrador, idempotencyKey: string): NuevaSolicitudInput {
  return {
    idempotencyKey,
    hogarId: b.hogarId,
    items: b.items,
    fecha: b.fecha,
    turno: turnoEfectivo(b) as NuevaSolicitudInput['turno'],
    metodoPago: 'tarjeta',
    quienAbre: b.quienAbre,
    ...(b.quienAbre === 'confianza' && b.personaConfianzaId ? { personaConfianzaId: b.personaConfianzaId } : {}),
    ...(b.patio ? { patio: true } : {}),
    ...(b.modalidad ? { modalidad: b.modalidad } : {}),
    aceptaPrivacidad: b.aceptaPrivacidad as true,
    ...(b.modo ? { modo: b.modo } : {}),
    ...(b.modo !== 'ofertas' && b.personaPreferidaId ? { personaPreferidaId: b.personaPreferidaId } : {}),
    ...(b.modo === 'ofertas' && centavosDeTexto(b.precioSugerido) != null
      ? { precioSugeridoCentavos: centavosDeTexto(b.precioSugerido) }
      : {}),
    ...(b.notas.trim() ? { notas: b.notas.trim() } : {}),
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
  // Modo, favorita y precio sugerido: la regla es del dominio (lo que Edgar habilitó).
  if (b.modo === 'ofertas' && Number.isNaN(centavosDeTexto(b.precioSugerido))) {
    errores.precioSugerido = MENSAJES_CAMPO.precioSugerido ?? 'Escribe solo el monto'
  } else if (r.success) {
    const pedido = normalizarPedido(r.data, FIXO_CONFIG)
    if (!pedido.ok) errores[b.modo === 'ofertas' ? 'precioSugerido' : 'modo'] = pedido.mensaje
  }
  delete errores.precioSugeridoCentavos
  return errores
}

export const CAMPOS_POR_PASO: Record<Paso, readonly string[]> = {
  1: ['hogarId'],
  2: ['items'],
  3: ['fecha', 'turno', 'metodoPago', 'notas', 'frecuencia'],
  4: ['aceptaPrivacidad', 'modo', 'personaPreferidaId', 'precioSugerido'],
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