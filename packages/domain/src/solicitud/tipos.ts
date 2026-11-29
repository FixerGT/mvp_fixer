import type { MunicipioId } from '../catalogo/municipios'
import type { TurnoId } from '../catalogo/turnos'
import type { Centavos } from '../util/dinero'

/** Flujo: solicitada → cotizada → confirmada → asignada → en_curso → finalizada → cerrada. */
export const ESTADOS = [
  'solicitada',
  'cotizada',
  'confirmada',
  'asignada',
  'en_curso',
  'finalizada',
  'cerrada',
  'cancelada',
] as const
export type Estado = (typeof ESTADOS)[number]

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  solicitada: 'Solicitada',
  cotizada: 'Cotizada',
  confirmada: 'Confirmada',
  asignada: 'Asignada',
  en_curso: 'En curso',
  finalizada: 'Finalizada',
  cerrada: 'Cerrada',
  cancelada: 'Cancelada',
}

/** Estados en los que todavía se puede cancelar (cualquier momento antes de "en curso"). */
export const ESTADOS_CANCELABLES: readonly Estado[] = [
  'solicitada',
  'cotizada',
  'confirmada',
  'asignada',
]

/**
 * Quién hace una acción. `personal` es quien presta el servicio (proveedor):
 * su `id` es el id del proveedor.
 */
export type TipoActor = 'cliente' | 'agente' | 'admin' | 'personal' | 'sistema'
export interface Actor {
  tipo: TipoActor
  id: string
  nombre: string
}

/**
 * Tamaño aproximado de la casa, por rangos (no metros exactos).
 * Opcional para el cliente. Si afecta el precio lo decide FIXO.
 */
export const TAMANOS = [
  { id: 'pequena', etiqueta: 'Hasta 60 m²' },
  { id: 'mediana', etiqueta: '60 a 120 m²' },
  { id: 'grande', etiqueta: '120 a 200 m²' },
  { id: 'muy_grande', etiqueta: 'Más de 200 m²' },
] as const
export type TamanoId = (typeof TAMANOS)[number]['id']
export const TAMANO_IDS = TAMANOS.map((t) => t.id) as [TamanoId, ...TamanoId[]]

export interface Inmueble {
  tipo: 'casa' | 'apartamento'
  habitaciones: number
  banos: number
  niveles: number
  mascotas: boolean
  notas: string
  /** null = el cliente prefirió no decirlo. */
  tamano?: TamanoId | null
}

export type MetodoVerificacionDireccion = 'llamada' | 'whatsapp_foto' | 'servicio_previo'

/** Confirmación de que la dirección existe y es de quien pide el servicio. */
export interface VerificacionDireccion {
  metodo: MetodoVerificacionDireccion
  nota: string
  por: Actor
  en: string
}

export type MetodoLlegada = 'qr' | 'pin' | 'manual'

/**
 * Confirmación de llegada: prueba que llegó la persona asignada y que el cliente estaba.
 * El cliente muestra el QR (o dicta el PIN); el personal lo escanea (o lo escribe).
 * El QR y el PIN se generan al asignar y solo los ve el cliente.
 */
export interface Llegada {
  qrToken: string
  pin: string
  intentosFallidos: number
  bloqueada: boolean
  metodo: MetodoLlegada | null
  registradaEn: string | null
  registradaPor: Actor | null
  /** Solo para registro manual del equipo. */
  motivoManual: string | null
}

export interface Cotizacion {
  version: number
  montoCentavos: Centavos
  detalle: string
  creadaPor: Actor
  creadaEn: string
  /** Solo la última versión está vigente; las anteriores quedan como historial. */
  vigente: boolean
  aceptadaEn: string | null
}

export type EstadoComprobante = 'en_revision' | 'verificado' | 'rechazado'
export interface Comprobante {
  /** Metadatos del archivo. El archivo en sí vive en almacenamiento privado (fase 2). */
  nombreArchivo: string
  tipoMime: string
  tamanoBytes: number
  subidoEn: string
  estado: EstadoComprobante
  motivoRechazo: string | null
  revisadoPor: Actor | null
  revisadoEn: string | null
}

export type ResultadoLlamada = 'conforme' | 'con_observaciones' | 'no_contesta'
export interface LlamadaCierre {
  resultado: ResultadoLlamada
  nota: string
  registradaPor: Actor
  registradaEn: string
}

export interface Evaluacion {
  estrellas: 1 | 2 | 3 | 4 | 5
  comentario: string
  creadaEn: string
}

export interface Cancelacion {
  motivo: string
  por: Actor
  en: string
  desdeEstado: Estado
}

export interface PasoHistorial {
  estado: Estado
  en: string
  por: Actor
}

export interface Solicitud {
  id: string
  /** Código corto legible para el equipo y el cliente, p. ej. "FX-0042". */
  codigo: string
  /** Token privado del enlace de seguimiento del cliente. */
  token: string
  creadaEn: string
  actualizadaEn: string
  estado: Estado
  servicioId: string
  municipioId: MunicipioId
  zona: number | null
  direccion: string
  referencias: string
  inmueble: Inmueble
  fecha: string
  turno: TurnoId
  cliente: { nombre: string; telefono: string }
  /** Cuenta del cliente, si pidió con cuenta. null = pidió sin cuenta (solo enlace). */
  clienteId: string | null
  /** Dirección guardada de la que salió esta solicitud. La dirección de arriba es una copia fija. */
  direccionId: string | null
  direccionVerificada: VerificacionDireccion | null
  privacidadAceptadaEn: string
  proveedorId: string | null
  llegada: Llegada | null
  finalizadaPor: Actor | null
  cotizaciones: Cotizacion[]
  comprobantes: Comprobante[]
  llamadaCierre: LlamadaCierre | null
  evaluacion: Evaluacion | null
  cancelacion: Cancelacion | null
  historial: PasoHistorial[]
}

export interface Proveedor {
  id: string
  nombre: string
  telefono: string
  municipios: MunicipioId[]
  activo: boolean
}

export interface UsuarioInterno {
  id: string
  nombre: string
  rol: 'admin' | 'agente'
  activo: boolean
}

export type EntidadBitacora = 'solicitud' | 'proveedor' | 'usuario' | 'servicio' | 'cliente'

/** Registro inmutable: quién, qué, cuándo, y cómo estaba antes y después. */
export interface EventoBitacora {
  id: string
  en: string
  actor: Actor
  accion: string
  entidad: EntidadBitacora
  entidadId: string
  antes: Record<string, unknown> | null
  despues: Record<string, unknown> | null
}
