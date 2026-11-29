import {
  FECHA_RE,
  MUNICIPIOS,
  normalizarTelefono,
  nuevaSolicitudSchema,
  sumarDias,
  type NuevaSolicitudInput,
  type TamanoId,
  type TurnoId,
} from '@fixer/domain'
import { MENSAJES_CAMPO } from '../content/textos'

/** Lo que el cliente va llenando. Puede estar incompleto: se valida al avanzar y al enviar. */
export interface Borrador {
  servicioId: string
  municipioId: string
  zona: number | null
  direccion: string
  referencias: string
  inmueble: {
    tipo: 'casa' | 'apartamento'
    habitaciones: number
    banos: number
    niveles: number
    mascotas: boolean
    notas: string
    /** Rango de tamaño. null = prefirió no decirlo. */
    tamano: TamanoId | null
  }
  fecha: string
  turno: TurnoId | ''
  /** Sin cuenta se piden aquí. Con cuenta salen de la cuenta. */
  nombre: string
  telefono: string
  aceptaPrivacidad: boolean
  /** Con cuenta: dirección guardada que eligió. */
  direccionId: string | null
  /** Con cuenta: eligió "Otra dirección" y llena el lugar a mano. */
  otraDireccion: boolean
  /** Con cuenta: guardar la otra dirección en "Mis direcciones". */
  guardarDireccion: boolean
  aliasDireccion: string
}

/** Lo que describe el lugar: se pide igual en una solicitud y en "Mis direcciones". */
export type LugarBorrador = Pick<
  Borrador,
  'municipioId' | 'zona' | 'direccion' | 'referencias' | 'inmueble'
>

export type Paso = 1 | 2 | 3
export const PASOS: readonly Paso[] = [1, 2, 3]

/** Clave de error (ruta de Zod unida con puntos) → mensaje. */
export type Errores = Record<string, string>

export function borradorVacio(): Borrador {
  return {
    servicioId: '',
    municipioId: '',
    zona: null,
    direccion: '',
    referencias: '',
    inmueble: {
      tipo: 'casa',
      habitaciones: 2,
      banos: 1,
      niveles: 1,
      mascotas: false,
      notas: '',
      tamano: null,
    },
    fecha: '',
    turno: '',
    nombre: '',
    telefono: '',
    aceptaPrivacidad: false,
    direccionId: null,
    otraDireccion: false,
    guardarDireccion: true,
    aliasDireccion: '',
  }
}

export function municipioTieneZonas(municipioId: string): boolean {
  return MUNICIPIOS.find((m) => m.id === municipioId)?.tieneZonas ?? false
}

/** Primera fecha que se puede elegir: mañana, en hora de Guatemala. */
export function fechaMinima(hoy: string): string {
  return sumarDias(hoy, 1)
}

/** Lo que se manda al repositorio. La zona solo aplica si el municipio tiene zonas. */
export function aEntrada(b: Borrador, idempotencyKey: string): NuevaSolicitudInput {
  return {
    idempotencyKey,
    servicioId: b.servicioId,
    municipioId: b.municipioId as NuevaSolicitudInput['municipioId'],
    zona: municipioTieneZonas(b.municipioId) ? b.zona : null,
    direccion: b.direccion,
    referencias: b.referencias,
    inmueble: b.inmueble,
    fecha: b.fecha,
    turno: b.turno as NuevaSolicitudInput['turno'],
    cliente: { nombre: b.nombre, telefono: b.telefono },
    aceptaPrivacidad: b.aceptaPrivacidad as true,
  }
}

/**
 * Traduce las rutas de error a mensajes para el cliente.
 * Usa el mensaje de `nuevaSolicitudSchema`; solo los campos que el esquema no explica
 * (selecciones como servicio, municipio o turno) llevan un texto propio.
 */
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

/** Valida todo el borrador con las reglas del dominio. La fecha además debe ser desde mañana. */
export function validar(b: Borrador, idempotencyKey: string, hoy: string): Errores {
  return validarEntrada(aEntrada(b, idempotencyKey), b, hoy)
}

/** Valida lo que se va a mandar (`entrada`) y la fecha del borrador. */
export function validarEntrada(entrada: NuevaSolicitudInput, b: Borrador, hoy: string): Errores {
  const r = nuevaSolicitudSchema.safeParse(entrada)
  const errores = r.success ? {} : mensajesDeError(r.error.issues)
  if (!b.fecha) errores.fecha = MENSAJES_CAMPO.fechaVacia
  else if (FECHA_RE.test(b.fecha) && b.fecha < fechaMinima(hoy))
    errores.fecha = MENSAJES_CAMPO.fechaPasada
  return errores
}

/** Campos (o prefijos de campo) que se piden en cada paso. */
export const CAMPOS_POR_PASO: Record<Paso, readonly string[]> = {
  1: ['servicioId'],
  2: [
    'direccionId',
    'aliasDireccion',
    'municipioId',
    'zona',
    'direccion',
    'referencias',
    'inmueble',
  ],
  3: ['fecha', 'turno', 'cliente', 'aceptaPrivacidad'],
}

export function erroresDelPaso(errores: Errores, paso: Paso): Errores {
  const campos = CAMPOS_POR_PASO[paso]
  return Object.fromEntries(
    Object.entries(errores).filter(([k]) => campos.some((c) => k === c || k.startsWith(`${c}.`))),
  )
}

/** Primer paso que tiene errores, para llevar al cliente ahí al enviar. */
export function primerPasoConError(errores: Errores): Paso | null {
  return PASOS.find((p) => Object.keys(erroresDelPaso(errores, p)).length > 0) ?? null
}

/** "55551234" o "+502 5555-1234" → "5555 1234" mientras se escribe. */
export function formatearTelefonoEntrada(valor: string): string {
  const d = normalizarTelefono(valor).slice(0, 8)
  return d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d
}

/** Id del control en la página para cada clave de error. */
export function idCampo(clave: string): string {
  return `campo-${clave.replace(/\./g, '-')}`
}
