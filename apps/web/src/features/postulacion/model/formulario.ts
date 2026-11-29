import {
  MUNICIPIOS,
  OPCIONES_DISPONIBILIDAD,
  OPCIONES_EXPERIENCIA,
  normalizarTelefono,
  nuevaPostulacionSchema,
  type MunicipioId,
  type NuevaPostulacionInput,
} from '@fixer/domain'
import type { ZodIssue } from 'zod'

export type BorradorPostulacion = {
  nombre: string
  telefono: string
  correo: string
  municipioId: MunicipioId | ''
  experiencia: string
  disponibilidad: string[]
  sobreTi: string
  cv: NuevaPostulacionInput['cv']
  aceptaPrivacidad: boolean
  trampa: string
}

export type ErroresPostulacion = Record<string, string>

export const borradorVacio = (): BorradorPostulacion => ({
  nombre: '',
  telefono: '',
  correo: '',
  municipioId: '',
  experiencia: '',
  disponibilidad: [],
  sobreTi: '',
  cv: null,
  aceptaPrivacidad: false,
  trampa: '',
})

export function formatearTelefonoEntrada(valor: string): string {
  const d = normalizarTelefono(valor).slice(0, 8)
  return d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d
}

const MIMES_CV = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
])

export function archivoCvDesdeFile(f: File | null): NuevaPostulacionInput['cv'] {
  if (!f) return null
  if (!MIMES_CV.has(f.type)) return null
  return { nombreArchivo: f.name, tipoMime: f.type as NonNullable<NuevaPostulacionInput['cv']>['tipoMime'], tamanoBytes: f.size }
}

export function aEntrada(b: BorradorPostulacion, idempotencyKey: string): NuevaPostulacionInput {
  return {
    idempotencyKey,
    nombre: b.nombre.trim(),
    telefono: normalizarTelefono(b.telefono),
    correo: b.correo.trim() ? b.correo.trim() : null,
    municipioId: b.municipioId as MunicipioId,
    experiencia: b.experiencia,
    disponibilidad: b.disponibilidad,
    sobreTi: b.sobreTi.trim(),
    cv: b.cv ?? null,
    aceptaPrivacidad: b.aceptaPrivacidad as true,
  }
}

export function validarPostulacion(b: BorradorPostulacion, idempotencyKey: string): ErroresPostulacion {
  if (b.trampa.trim()) return { trampa: 'No se pudo enviar.' }
  const r = nuevaPostulacionSchema.safeParse(aEntrada(b, idempotencyKey))
  if (r.success) return {}
  const errores: ErroresPostulacion = {}
  for (const i of r.error.issues) agregarIssue(errores, i)
  return errores
}

function agregarIssue(errores: ErroresPostulacion, i: ZodIssue) {
  const k = i.path.join('.') || '_'
  errores[k] ??= i.message
}

export function idCampo(campo: string) {
  return `postulacion-${campo}`
}

export { MUNICIPIOS, OPCIONES_DISPONIBILIDAD, OPCIONES_EXPERIENCIA }