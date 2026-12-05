import type { MunicipioId } from '../catalogo/municipios'
import type { TurnoId } from '../catalogo/turnos'
import type { HogarSnapshot } from '../hogar/tipos'
import type { Centavos } from '../util/dinero'
import type { Propina } from '../pagos/propina'
import type { EnCamino } from './en-camino'
import type { CambioPersona, ModoSolicitud, Ofrecimiento, RespuestaOfrecimiento } from './modos'
import type { Publicacion } from './ofertas'
import type { Reprogramacion } from './reprogramacion'
import type { Disputa, Verificacion } from './verificacion'

/** Flujo principal + disputa. `finalizada` = esperando confirmación del cliente. */
export const ESTADOS = [
  'solicitada',
  'cotizada',
  'confirmada',
  'asignada',
  'en_curso',
  'finalizada',
  'en_disputa',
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
  finalizada: 'Por confirmar',
  en_disputa: 'Reclamo abierto',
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

export type TipoActor = 'cliente' | 'agente' | 'admin' | 'proveedor' | 'sistema'
export interface Actor {
  tipo: TipoActor
  id: string
  nombre: string
}

export interface ItemSolicitud {
  servicioId: string
  cantidad: number
}

/** Solo para pantallas que aún no migran (bloques D+); no usar en reglas nuevas. */
export type Inmueble = InmuebleLegacy
export interface InmuebleLegacy {
  tipo: 'casa' | 'apartamento'
  habitaciones: number
  banos: number
  niveles: number
  mascotas: boolean
  notas: string
}

export interface Cotizacion {
  version: number
  montoCentavos: Centavos
  detalle: string
  creadaPor: Actor
  creadaEn: string
  vigente: boolean
  aceptadaEn: string | null
}

export type EstadoComprobante = 'en_revision' | 'verificado' | 'rechazado'
export interface Comprobante {
  nombreArchivo: string
  tipoMime: string
  tamanoBytes: number
  /** Referencia al archivo en el almacén (con la API). Sin ella, solo hay metadatos. */
  archivoId?: string | null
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
  /** Etiquetas rápidas ("Puntual", "Muy limpia"). Faltan en evaluaciones anteriores. */
  etiquetas?: string[]
}

/** Lo que costó cancelar (`solicitud/cancelacion.ts`). Sin cargo, no se guarda. */
export interface CargoCancelacion {
  cargoCentavos: Centavos
  /** Lo que recibe la persona que estaba asignada. */
  paraPersonalCentavos: Centavos
  /** Lo que se le devuelve al cliente si ya había pagado. */
  devolucionCentavos: Centavos
}

export interface Cancelacion {
  motivo: string
  por: Actor
  en: string
  desdeEstado: Estado
  /** Hasta cuándo no tenía cargo (si ya había aceptado el precio). */
  sinCargoHasta?: string | null
  cargo?: CargoCancelacion | null
}

export interface PasoHistorial {
  estado: Estado
  en: string
  por: Actor
}

export type MetodoPago = 'transferencia' | 'tarjeta' | 'efectivo'

export type OrigenSolicitud = 'cliente' | 'telefono'

export interface Solicitud {
  id: string
  codigo: string
  token: string
  creadaEn: string
  actualizadaEn: string
  estado: Estado
  clienteId: string
  hogarId: string
  hogarSnapshot: HogarSnapshot
  items: ItemSolicitud[]
  metodoPago: MetodoPago
  fecha: string
  turno: TurnoId
  /**
   * Cuándo aceptó el cliente el aviso al pedir. `null` si la pidió el equipo por teléfono:
   * en ese caso el cliente acepta el aviso en su cuenta al entrar por primera vez.
   */
  privacidadAceptadaEn: string | null
  /** `telefono`: la pidió el equipo a nombre del cliente durante una llamada. Si falta, la pidió el cliente. */
  origen?: OrigenSolicitud
  proveedorId: string | null
  cotizaciones: Cotizacion[]
  comprobantes: Comprobante[]
  llamadaCierre: LlamadaCierre | null
  verificacion: Verificacion
  disputa: Disputa | null
  evaluacion: Evaluacion | null
  cancelacion: Cancelacion | null
  historial: PasoHistorial[]
  /**
   * "Voy en camino": desde cuándo va hacia la casa la persona asignada. Sin coordenadas: la
   * última ubicación vive aparte y se borra al llegar. Se quita al llegar, reasignar o cancelar.
   */
  enCamino?: EnCamino | null
  /** Cómo se elige a la persona (`modos.ts`). Si falta, «Fixer elige» (`rapido`). */
  modo?: ModoSolicitud
  /** Persona que pidió el cliente (su favorita) o la que eligió entre las ofertas. */
  personaPreferidaId?: string | null
  /** Notas del cliente para la persona que va. La ve solo quien queda asignada y el equipo. */
  notas?: string
  /** Visita de una limpieza fija (`recurrencia.ts`). */
  recurrenciaId?: string | null
  /** «Fixer elige»: servicio ofrecido a una persona, esperando su respuesta. */
  ofrecimiento?: Ofrecimiento | null
  /** «Fixer elige»: a quién se le ofreció antes y qué respondió. */
  ofrecimientos?: RespuestaOfrecimiento[]
  /** El cliente pidió cambiar a la persona asignada; lo resuelve el equipo. */
  cambioPersona?: CambioPersona | null
  /** «Con ofertas»: el trabajo publicado y las ofertas que recibió. */
  publicacion?: Publicacion | null
  /** Cambios de fecha, en orden. Falta si nunca se cambió. */
  reprogramaciones?: Reprogramacion[]
  /** Propina del cliente para la persona que hizo el servicio. */
  propina?: Propina | null
  /** @deprecated Hasta bloque D en web; el mock lo rellena al leer. */
  servicioId?: string
  municipioId?: MunicipioId
  zona?: number | null
  direccion?: string
  referencias?: string
  inmueble?: InmuebleLegacy
  cliente?: { nombre: string; telefono: string }
}

export interface Proveedor {
  id: string
  nombre: string
  telefono: string
  municipios: MunicipioId[]
  activo: boolean
  foto: string | null
  identidadVerificadaEn: string | null
  reclamosPerdidos: number
}

export interface UsuarioInterno {
  id: string
  nombre: string
  /** Entra al panel con este teléfono y un código. */
  telefono: string
  rol: 'admin' | 'agente'
  activo: boolean
}

export type EntidadBitacora =
  | 'solicitud'
  | 'proveedor'
  | 'usuario'
  | 'servicio'
  | 'postulacion'
  | 'hogar'
  | 'cliente'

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