import { z } from 'zod'
import { MUNICIPIO_IDS } from '../catalogo/municipios'
import { TURNO_IDS } from '../catalogo/turnos'
import { esTelefonoGT, normalizarTelefono } from '../util/telefono'
import { FECHA_RE } from '../util/tiempo'
import { TAMANO_IDS } from './tipos'

const texto = (max: number) => z.string().trim().max(max)

export const inmuebleSchema = z.object({
  tipo: z.enum(['casa', 'apartamento']),
  habitaciones: z.number().int().min(0).max(20),
  banos: z.number().int().min(0).max(20),
  niveles: z.number().int().min(1).max(6),
  mascotas: z.boolean(),
  notas: texto(500).default(''),
  tamano: z.enum(TAMANO_IDS).nullable().default(null),
})

/** Teléfono de Guatemala (8 dígitos). Se guarda normalizado, sin espacios. */
export const telefonoSchema = z
  .string()
  .refine(esTelefonoGT, 'Número de 8 dígitos')
  .transform(normalizarTelefono)

/** Lo que manda el cliente al pedir un servicio. Solo lo necesario. */
export const nuevaSolicitudSchema = z.object({
  /** Clave de idempotencia generada por el formulario: repetir el envío no duplica. */
  idempotencyKey: z.uuid(),
  servicioId: z.string().min(1).max(64),
  municipioId: z.enum(MUNICIPIO_IDS),
  zona: z.number().int().min(1).max(25).nullable(),
  direccion: texto(200).min(5, 'Escribe la dirección'),
  referencias: texto(200).default(''),
  inmueble: inmuebleSchema,
  fecha: z.string().regex(FECHA_RE, 'Fecha inválida'),
  turno: z.enum(TURNO_IDS),
  cliente: z.object({
    nombre: texto(80).min(2, 'Escribe tu nombre'),
    telefono: telefonoSchema,
  }),
  /** Cuenta y dirección guardada, si el cliente pidió con cuenta. */
  clienteId: z.string().min(1).max(64).nullable().default(null),
  direccionId: z.string().min(1).max(64).nullable().default(null),
  aceptaPrivacidad: z.literal(true, { error: 'Necesitamos tu autorización' }),
})
export type NuevaSolicitudInput = z.input<typeof nuevaSolicitudSchema>
export type NuevaSolicitud = z.output<typeof nuevaSolicitudSchema>

export const TIPOS_COMPROBANTE = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const
export const MAX_COMPROBANTE_BYTES = 5 * 1024 * 1024

export const archivoComprobanteSchema = z.object({
  nombre: texto(120).min(1),
  tipoMime: z.enum(TIPOS_COMPROBANTE, { error: 'Sube una foto (JPG, PNG, WEBP) o un PDF' }),
  tamanoBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_COMPROBANTE_BYTES, 'El archivo pesa más de 5 MB'),
})

const motivo = texto(300).min(3, 'Escribe el motivo')

/** Acciones sobre una solicitud. Cada una pasa por la máquina de estados. */
export const accionSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('cotizar'),
    montoCentavos: z.number().int().positive().max(100_000_00),
    detalle: texto(500).min(3, 'Explica qué incluye'),
  }),
  z.object({ tipo: z.literal('aceptar_cotizacion'), version: z.number().int().positive() }),
  z.object({ tipo: z.literal('subir_comprobante'), archivo: archivoComprobanteSchema }),
  z.object({ tipo: z.literal('verificar_comprobante') }),
  z.object({ tipo: z.literal('rechazar_comprobante'), motivo }),
  z.object({ tipo: z.literal('asignar'), proveedorId: z.string().min(1) }),
  z.object({
    tipo: z.literal('verificar_direccion'),
    metodo: z.enum(['llamada', 'whatsapp_foto', 'servicio_previo']),
    nota: texto(300).default(''),
  }),
  /** El personal confirma su llegada con el QR que muestra el cliente o con el PIN que le dicta. */
  z.object({
    tipo: z.literal('registrar_llegada'),
    metodo: z.enum(['qr', 'pin']),
    codigo: texto(200).min(1, 'Escribe el código'),
  }),
  /** Respaldo del equipo (sin QR ni PIN). Exige motivo y queda en la bitácora. */
  z.object({ tipo: z.literal('registrar_llegada_manual'), motivo }),
  z.object({ tipo: z.literal('finalizar') }),
  z.object({
    tipo: z.literal('registrar_llamada'),
    resultado: z.enum(['conforme', 'con_observaciones', 'no_contesta']),
    nota: texto(500).default(''),
  }),
  z.object({ tipo: z.literal('cerrar') }),
  z.object({ tipo: z.literal('cancelar'), motivo }),
  z.object({
    tipo: z.literal('evaluar'),
    estrellas: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    comentario: texto(500).default(''),
  }),
])
export type AccionInput = z.input<typeof accionSchema>
export type Accion = z.output<typeof accionSchema>
export type TipoAccion = Accion['tipo']
