import type { FixoConfig } from '../config/fixo.config'
import type { Lector } from '../hogar/privacidad'
import { participaEnSolicitud } from '../solicitud/participantes'
import type { Solicitud } from '../solicitud/tipos'
import { sumarHoras } from '../util/tiempo'

/**
 * Archivos que se suben a Fixer: fotos del servicio (fachada, antes y después), comprobantes de
 * pago y documentos de las postulaciones. Aquí viven las reglas (qué tipo, cuánto pesa, quién lo
 * ve y cuándo se borra); dónde se guarda lo decide cada repositorio. En la base solo queda una
 * referencia (`archivoId`), nunca el contenido.
 */

export const PROPOSITOS_ARCHIVO = ['foto_servicio', 'comprobante', 'cv', 'dpi'] as const
export type PropositoArchivo = (typeof PROPOSITOS_ARCHIVO)[number]

const MB = 1024 * 1024

export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'] as const

export interface ReglaArchivo {
  /** Tipos permitidos. El servidor los revisa por el contenido, no por el nombre. */
  tipos: readonly string[]
  maxBytes: number
  /** Para los mensajes: «la foto», «el comprobante»… */
  nombre: string
}

export const REGLAS_ARCHIVOS: Record<PropositoArchivo, ReglaArchivo> = {
  // El teléfono reduce la foto antes de enviarla; 2 MB deja margen de sobra.
  foto_servicio: { tipos: ['image/jpeg', 'image/webp'], maxBytes: 2 * MB, nombre: 'La foto' },
  comprobante: {
    tipos: [...TIPOS_IMAGEN, 'application/pdf'],
    maxBytes: 5 * MB,
    nombre: 'El comprobante',
  },
  cv: {
    tipos: [
      ...TIPOS_IMAGEN,
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    maxBytes: 5 * MB,
    nombre: 'El archivo',
  },
  dpi: { tipos: [...TIPOS_IMAGEN, 'application/pdf'], maxBytes: 5 * MB, nombre: 'El DPI' },
}

export type RevisionArchivo = { ok: true } | { ok: false; mensaje: string }

/** ¿Se puede guardar? Tipo permitido, no vacío y dentro del tamaño máximo. */
export function revisarArchivo(
  proposito: PropositoArchivo,
  a: { tipoMime: string; tamanoBytes: number },
): RevisionArchivo {
  const regla = REGLAS_ARCHIVOS[proposito]
  if (!regla) return { ok: false, mensaje: 'No reconocemos ese tipo de archivo.' }
  if (!regla.tipos.includes(a.tipoMime)) {
    return { ok: false, mensaje: `${regla.nombre} tiene un formato que no aceptamos.` }
  }
  if (!Number.isFinite(a.tamanoBytes) || a.tamanoBytes <= 0) {
    return { ok: false, mensaje: 'El archivo está vacío.' }
  }
  if (a.tamanoBytes > regla.maxBytes) {
    return {
      ok: false,
      mensaje: `${regla.nombre} pesa más de ${Math.round(regla.maxBytes / MB)} MB.`,
    }
  }
  return { ok: true }
}

/** Lo que el repositorio sabe de un archivo guardado (sin el contenido). */
export interface ArchivoGuardado {
  id: string
  proposito: PropositoArchivo
  /** Servicio al que pertenece (fotos y comprobantes). */
  solicitudId: string | null
  creadoEn: string
  /** Cuándo quedó ligado a su solicitud o postulación. null = se subió y nadie lo usó. */
  vinculadoEn: string | null
}

const esEquipo = (l: Pick<Lector, 'tipo'>) => l.tipo === 'agente' || l.tipo === 'admin'

/**
 * ¿Quién puede abrir el archivo?
 *  - fotos del servicio: el cliente dueño, la persona asignada y nuestro equipo
 *    (el enlace de seguimiento `/s/[token]` no lleva fotos);
 *  - comprobante de pago: el cliente dueño y nuestro equipo;
 *  - CV y DPI de una postulación: solo nuestro equipo.
 */
export function puedeVerArchivo(
  a: Pick<ArchivoGuardado, 'proposito'>,
  solicitud: Pick<Solicitud, 'clienteId' | 'proveedorId'> | null,
  lector: Pick<Lector, 'tipo' | 'id'>,
): boolean {
  if (esEquipo(lector)) return true
  switch (a.proposito) {
    case 'foto_servicio':
      return solicitud != null && participaEnSolicitud(solicitud, lector)
    case 'comprobante':
      return solicitud != null && lector.tipo === 'cliente' && solicitud.clienteId === lector.id
    default:
      return false
  }
}

/** Horas que puede quedar un archivo subido sin que nadie lo use antes de borrarlo. */
export const HORAS_ARCHIVO_SIN_USAR = 24

/** Cuándo se cerró (o canceló) el servicio, o null si sigue abierto. */
export function cierreDelServicio(s: Pick<Solicitud, 'estado' | 'historial'>): string | null {
  if (s.estado !== 'cerrada' && s.estado !== 'cancelada') return null
  return [...s.historial].reverse().find((h) => h.estado === s.estado)?.en ?? null
}

/**
 * ¿Ya se puede borrar? Retención configurable en `FixoConfig` (pendiente de confirmar con Edgar):
 *  - archivo que se subió y nadie usó: a las `HORAS_ARCHIVO_SIN_USAR`;
 *  - fotos del servicio: `retencionFotosDias` después de cerrar o cancelar, si no hay un
 *    reclamo abierto (con reclamo, la solicitud no está cerrada y las fotos se quedan);
 *  - DPI: `retencionDpiDias` después de subirlo;
 *  - comprobantes y CV: se guardan (sin plazo definido todavía).
 */
export function archivoVencido(
  a: ArchivoGuardado,
  solicitud: Pick<Solicitud, 'estado' | 'historial'> | null,
  ahora: string,
  config: Pick<FixoConfig, 'retencionFotosDias' | 'retencionDpiDias'>,
): boolean {
  if (!a.vinculadoEn) return ahora > sumarHoras(a.creadoEn, HORAS_ARCHIVO_SIN_USAR)
  if (a.proposito === 'dpi') return ahora > sumarHoras(a.creadoEn, config.retencionDpiDias * 24)
  if (a.proposito === 'foto_servicio') {
    const cierre = solicitud ? cierreDelServicio(solicitud) : null
    return cierre != null && ahora > sumarHoras(cierre, config.retencionFotosDias * 24)
  }
  return false
}
