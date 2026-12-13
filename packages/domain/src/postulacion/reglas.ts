import { z } from 'zod'
import { MUNICIPIO_IDS } from '../catalogo/municipios'
import {
  ETIQUETA_PUNTO,
  decidirPunto,
  puntosFaltantes,
  verificacionCompleta,
  verificacionPersonalVacia,
  type PuntoVerificacion,
} from '../personal/verificacion-personal'
import type { Actor, Proveedor } from '../solicitud/tipos'
import type {
  EstadoPostulacionPropio,
  EtapaPostulacion,
  NuevaPostulacionInput,
  NotaPostulacion,
  Postulacion,
  PasoPostulacion,
} from './tipos'

// ---------------------------------------------------------------------------
// Opciones de formulario
// ---------------------------------------------------------------------------

export const OPCIONES_EXPERIENCIA = [
  'Menos de 1 año',
  '1 a 3 años',
  '3 a 5 años',
  'Más de 5 años',
] as const

export const OPCIONES_DISPONIBILIDAD = [
  'Mañana 8:00–12:00',
  'Tarde 13:00–17:00',
  'Fin de semana',
] as const

// ---------------------------------------------------------------------------
// Validación con zod
// ---------------------------------------------------------------------------

const archivoCvSchema = z.object({
  nombreArchivo: z.string().min(1),
  tipoMime: z.enum([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ]),
  tamanoBytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024, 'El archivo no puede pesar más de 5 MB.'),
  archivoId: z.string().min(1).max(64).nullish(),
})

export const nuevaPostulacionSchema = z.object({
  idempotencyKey: z.uuid('La clave de la postulación no es válida.'),
  nombre: z.string().trim().min(2, 'Escribe tu nombre completo.').max(120),
  telefono: z.string().regex(/^[2-7]\d{7}$/, 'El teléfono debe tener 8 dígitos.'),
  correo: z.string().email('Escribe un correo válido.').max(200).nullish(),
  municipioId: z.enum(MUNICIPIO_IDS),
  experiencia: z.enum(OPCIONES_EXPERIENCIA),
  disponibilidad: z
    .array(z.enum(OPCIONES_DISPONIBILIDAD))
    .min(1, 'Elige al menos una disponibilidad.'),
  sobreTi: z
    .string()
    .trim()
    .min(1, 'Cuéntanos algo sobre ti.')
    .max(500, 'Máximo 500 caracteres.'),
  cv: archivoCvSchema.nullish(),
  aceptaPrivacidad: z.literal(true, { error: 'Debes aceptar la política de privacidad.' }),
})

export type NuevaPostulacionValidada = z.output<typeof nuevaPostulacionSchema>

// ---------------------------------------------------------------------------
// Referencia pública: PO-AAMMDD-XXXX  (4 letras A-Z sin I/O)
// ---------------------------------------------------------------------------

/** Letras permitidas: A-Z excepto I y O para evitar confusión visual. */
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'

/**
 * Genera la referencia pública de una postulación.
 * @param fecha  - fecha en formato 'YYYY-MM-DD' (hora de Guatemala)
 * @param aleatorio - string con solo caracteres válidos (A-Z sin I/O) de al menos 4 chars
 */
export function referenciaPostulacion(fecha: string, aleatorio: string): string {
  const aammdd = fecha.replace(/-/g, '').slice(2, 8) // 'YYMMDD'
  const sufijo = aleatorio
    .toUpperCase()
    .split('')
    .filter((c) => LETRAS.includes(c))
    .slice(0, 4)
    .join('')
    .padEnd(4, 'A') // fallback por si quedan menos de 4
  return `PO-${aammdd}-${sufijo}`
}

/** Genera 4 letras aleatorias válidas para la referencia (sin I/O). */
export function aleatorioReferencia(): string {
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes)
    .map((b) => LETRAS[b % LETRAS.length])
    .join('')
}

// ---------------------------------------------------------------------------
// Máquina de estados
// ---------------------------------------------------------------------------

/** Transiciones válidas desde cada etapa. */
export const TRANSICIONES_POSTULACION: Record<EtapaPostulacion, readonly EtapaPostulacion[]> = {
  nueva: ['en_revision', 'rechazada'],
  en_revision: ['entrevista', 'rechazada'],
  entrevista: ['aprobada', 'rechazada'],
  aprobada: [],
  rechazada: [],
}

/** Decide un punto del checklist de verificación. Solo el equipo; queda en la bitácora. */
export function decidirVerificacion(
  p: Postulacion,
  punto: PuntoVerificacion,
  decision: { estado: 'aprobado' | 'rechazado'; nota?: string; archivoId?: string | null; referenciasConfirmadas?: number },
  ctx: { actor: Actor; ahora: string },
): { ok: true; valor: ResultadoMover } | { ok: false; error: string } {
  if (!puedeGestionarPostulaciones(ctx.actor)) return { ok: false, error: 'Solo el equipo verifica al personal.' }
  if (p.etapa === 'aprobada' || p.etapa === 'rechazada') return { ok: false, error: 'La postulación ya está cerrada.' }
  const r = decidirPunto(p.verificacion ?? verificacionPersonalVacia(), punto, {
    ...decision,
    porUsuarioId: ctx.actor.id,
    ahora: ctx.ahora,
  })
  if (!r.ok) return { ok: false, error: r.mensaje }
  return {
    ok: true,
    valor: {
      postulacion: { ...p, verificacion: r.verificacion, actualizadaEn: ctx.ahora },
      evento: {
        en: ctx.ahora,
        actor: ctx.actor,
        accion: 'verificar_personal',
        entidad: 'postulacion',
        entidadId: p.id,
        antes: { [punto]: (p.verificacion ?? verificacionPersonalVacia())[punto].estado },
        despues: { [punto]: decision.estado },
      },
    },
  }
}

export function puedeMover(desde: EtapaPostulacion, hacia: EtapaPostulacion): boolean {
  return (TRANSICIONES_POSTULACION[desde] as readonly string[]).includes(hacia)
}

// ---------------------------------------------------------------------------
// Mover postulación
// ---------------------------------------------------------------------------

export interface OpcionesMover {
  actor: Actor
  ahora: string
  motivoRechazo?: string
  nota?: string
}

export interface EventoPostulacion {
  en: string
  actor: Actor
  accion: string
  entidad: 'postulacion'
  entidadId: string
  antes: Record<string, unknown> | null
  despues: Record<string, unknown> | null
}

export interface ResultadoMover {
  postulacion: Postulacion
  evento: EventoPostulacion
}

export function moverPostulacion(
  p: Postulacion,
  hacia: EtapaPostulacion,
  opciones: OpcionesMover,
): { ok: true; valor: ResultadoMover } | { ok: false; error: string } {
  if (!puedeMover(p.etapa, hacia)) {
    return {
      ok: false,
      error: `No se puede mover de "${p.etapa}" a "${hacia}".`,
    }
  }
  if (hacia === 'rechazada' && !opciones.motivoRechazo?.trim()) {
    return { ok: false, error: 'El motivo de rechazo es obligatorio.' }
  }
  if (hacia === 'aprobada') {
    const faltan = puntosFaltantes(p.verificacion ?? verificacionPersonalVacia())
    if (faltan.length > 0)
      return { ok: false, error: `Faltan por aprobar: ${faltan.map((f) => ETIQUETA_PUNTO[f]).join(', ')}.` }
    if (!verificacionCompleta(p.verificacion ?? verificacionPersonalVacia()))
      return { ok: false, error: 'Confirma al menos 2 referencias.' }
  }

  const paso: PasoPostulacion = { etapa: hacia, en: opciones.ahora, por: opciones.actor }
  const notas: NotaPostulacion[] = opciones.nota?.trim()
    ? [
        ...p.notas,
        { texto: opciones.nota.trim(), por: opciones.actor, en: opciones.ahora, etapa: hacia },
      ]
    : p.notas

  const nueva: Postulacion = {
    ...p,
    etapa: hacia,
    actualizadaEn: opciones.ahora,
    motivoRechazo:
      hacia === 'rechazada' ? (opciones.motivoRechazo ?? null) : p.motivoRechazo,
    historial: [...p.historial, paso],
    notas,
  }

  const evento: EventoPostulacion = {
    en: opciones.ahora,
    actor: opciones.actor,
    accion: hacia === 'aprobada' ? 'aprobar_postulacion' : 'mover_postulacion',
    entidad: 'postulacion',
    entidadId: p.id,
    antes: { etapa: p.etapa },
    despues: { etapa: hacia },
  }

  return { ok: true, valor: { postulacion: nueva, evento } }
}

// ---------------------------------------------------------------------------
// Crear proveedor desde postulación aprobada
// ---------------------------------------------------------------------------

export function proveedorDesdePostulacion(p: Postulacion, id: string, ahora: string): Proveedor {
  return {
    id,
    nombre: p.nombre,
    telefono: p.telefono,
    municipios: [p.municipioId],
    activo: true,
    foto: null,
    identidadVerificadaEn: ahora,
    reclamosPerdidos: 0,
  }
}

// ---------------------------------------------------------------------------
// Crear y anotar (las usan el mock y el servidor)
// ---------------------------------------------------------------------------

/** Quien se postula desde la web, sin cuenta. Queda así en el historial y en la bitácora. */
export const POSTULANTE_WEB: Actor = { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' }

/** Las postulaciones las revisa y mueve nuestro equipo (agente o admin). */
export function puedeGestionarPostulaciones(actor: Pick<Actor, 'tipo'>): boolean {
  return actor.tipo === 'agente' || actor.tipo === 'admin'
}

/** Arma la postulación nueva (etapa «nueva») y su evento. No guarda nada. */
export function crearPostulacion(
  data: NuevaPostulacionValidada,
  ctx: { id: string; ahora: string; referencia: string },
): ResultadoMover {
  const { id, ahora, referencia } = ctx
  const postulacion: Postulacion = {
    id,
    referencia,
    creadaEn: ahora,
    actualizadaEn: ahora,
    etapa: 'nueva',
    nombre: data.nombre,
    telefono: data.telefono,
    correo: data.correo ?? null,
    municipioId: data.municipioId,
    experiencia: data.experiencia,
    disponibilidad: data.disponibilidad,
    sobreTi: data.sobreTi,
    cv: data.cv
      ? {
          nombreArchivo: data.cv.nombreArchivo,
          tipoMime: data.cv.tipoMime,
          tamanoBytes: data.cv.tamanoBytes,
          ...(data.cv.archivoId ? { archivoId: data.cv.archivoId } : {}),
        }
      : null,
    privacidadAceptadaEn: ahora,
    notas: [],
    historial: [{ etapa: 'nueva', en: ahora, por: POSTULANTE_WEB }],
    motivoRechazo: null,
    proveedorId: null,
  }
  return {
    postulacion,
    evento: {
      en: ahora,
      actor: POSTULANTE_WEB,
      accion: 'crear',
      entidad: 'postulacion',
      entidadId: id,
      antes: null,
      despues: { referencia, etapa: 'nueva', nombre: postulacion.nombre },
    },
  }
}

export type ResultadoNota =
  | { ok: true; valor: ResultadoMover }
  | { ok: false; error: { codigo: 'SIN_PERMISO' | 'DATOS_INVALIDOS'; mensaje: string } }

/** Nota interna del equipo sobre una postulación. */
export function agregarNotaPostulacion(
  p: Postulacion,
  texto: string,
  ctx: { actor: Actor; ahora: string },
): ResultadoNota {
  if (!puedeGestionarPostulaciones(ctx.actor)) {
    return { ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo puede agregar notas.' } }
  }
  const limpio = texto.trim().slice(0, 1000)
  if (!limpio) {
    return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: 'La nota no puede estar vacía.' } }
  }
  return {
    ok: true,
    valor: {
      postulacion: {
        ...p,
        actualizadaEn: ctx.ahora,
        notas: [...p.notas, { texto: limpio, por: ctx.actor, en: ctx.ahora, etapa: p.etapa }],
      },
      evento: {
        en: ctx.ahora,
        actor: ctx.actor,
        accion: 'nota',
        entidad: 'postulacion',
        entidadId: p.id,
        antes: null,
        despues: { nota: limpio },
      },
    },
  }
}

/**
 * Respuesta al repetir el envío del formulario. La persona ya tiene su referencia;
 * las notas del equipo, el motivo y el historial interno no vuelven a salir.
 */
export function postulacionParaQuienLaEnvio(p: Postulacion): Postulacion {
  return {
    ...p,
    notas: [],
    motivoRechazo: null,
    historial: [{ etapa: p.etapa, en: p.actualizadaEn, por: POSTULANTE_WEB }],
    cv: p.cv
      ? {
          nombreArchivo: p.cv.nombreArchivo,
          tipoMime: p.cv.tipoMime,
          tamanoBytes: p.cv.tamanoBytes,
        }
      : null,
  }
}

/**
 * Lo que puede ver quien se postuló. Solo nombre, referencia y etapa.
 * Las notas, el CV, el teléfono y el historial no salen de aquí.
 */
export function estadoPropioDe(postulaciones: readonly Postulacion[]): EstadoPostulacionPropio {
  const orden = [...postulaciones].sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn))
  return {
    nombre: orden[0]?.nombre ?? '',
    postulaciones: orden.map((p) => ({
      referencia: p.referencia,
      etapa: p.etapa,
      actualizadaEn: p.actualizadaEn,
    })),
  }
}

/** Evento de bitácora del proveedor que nace al aprobar una postulación. */
export function eventoProveedorAprobado(
  proveedor: Proveedor,
  actor: Actor,
  ahora: string,
): Omit<EventoPostulacion, 'entidad'> & { entidad: 'proveedor' } {
  return {
    en: ahora,
    actor,
    accion: 'crear',
    entidad: 'proveedor',
    entidadId: proveedor.id,
    antes: null,
    despues: { nombre: proveedor.nombre, municipios: proveedor.municipios },
  }
}

export type { NuevaPostulacionInput }
