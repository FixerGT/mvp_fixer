import { MUNICIPIOS, type MunicipioId } from '@fixer/domain'
import { z } from 'zod'
import type { Borrador } from './borrador'

const municipios = new Set<string>(MUNICIPIOS.map((m) => m.id))

const inmuebleCrudo = z
  .object({
    tipo: z.enum(['casa', 'apartamento']).optional(),
    habitaciones: z.coerce.number().int().min(1).max(15).optional(),
    banos: z.coerce.number().int().min(1).max(10).optional(),
    niveles: z.coerce.number().int().min(1).max(5).optional(),
    mascotas: z
      .union([z.literal('1'), z.literal('0'), z.literal('true'), z.literal('false')])
      .optional()
      .transform((v) => v === '1' || v === 'true'),
    notas: z.string().max(300).optional(),
  })
  .passthrough()

const prefillCrudo = z
  .object({
    municipioId: z.string().optional(),
    zona: z
      .string()
      .optional()
      .transform((v) => {
        if (v === undefined || v === '' || v === 'null') return undefined
        const n = Number(v)
        return Number.isFinite(n) ? n : undefined
      }),
    direccion: z.string().max(200).optional(),
    referencias: z.string().max(200).optional(),
    tipo: z.enum(['casa', 'apartamento']).optional(),
    habitaciones: z.coerce.number().int().min(1).max(15).optional(),
    banos: z.coerce.number().int().min(1).max(10).optional(),
    niveles: z.coerce.number().int().min(1).max(5).optional(),
    mascotas: z
      .union([z.literal('1'), z.literal('0'), z.literal('true'), z.literal('false')])
      .optional(),
    notas: z.string().max(300).optional(),
  })
  .passthrough()

export type ParamsPrefill = Record<string, string | string[] | undefined>

/** Lee parámetros de URL y devuelve solo los campos válidos para el borrador. */
export function prefillDesdeParams(
  params: ParamsPrefill,
  base: Borrador,
): { borrador: Borrador; hayCambios: boolean } {
  const planos: Record<string, string> = {}
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === 'string') planos[k] = v
  }
  const r = prefillCrudo.safeParse(planos)
  if (!r.success) return { borrador: base, hayCambios: false }

  const p = r.data
  let borrador = base
  let hayCambios = false

  if (p.municipioId && municipios.has(p.municipioId)) {
    borrador = { ...borrador, municipioId: p.municipioId as MunicipioId }
    hayCambios = true
  }
  if (p.zona !== undefined && p.zona >= 1 && p.zona <= 25) {
    borrador = { ...borrador, zona: p.zona }
    hayCambios = true
  }
  if (p.direccion?.trim()) {
    borrador = { ...borrador, direccion: p.direccion.trim() }
    hayCambios = true
  }
  if (p.referencias !== undefined) {
    borrador = { ...borrador, referencias: p.referencias.slice(0, 200) }
    hayCambios = true
  }

  const imm = inmuebleCrudo.safeParse(planos)
  if (imm.success) {
    const i = imm.data
    const inmueble = { ...borrador.inmueble }
  let inmCambio = false
    if (i.tipo) {
      inmueble.tipo = i.tipo
      inmCambio = true
    }
    if (i.habitaciones !== undefined) {
      inmueble.habitaciones = i.habitaciones
      inmCambio = true
    }
    if (i.banos !== undefined) {
      inmueble.banos = i.banos
      inmCambio = true
    }
    if (i.niveles !== undefined) {
      inmueble.niveles = i.niveles
      inmCambio = true
    }
    if (i.mascotas !== undefined) {
      inmueble.mascotas = i.mascotas
      inmCambio = true
    }
    if (i.notas !== undefined) {
      inmueble.notas = i.notas
      inmCambio = true
    }
    if (p.tipo && !i.tipo) {
      inmueble.tipo = p.tipo
      inmCambio = true
    }
    if (p.habitaciones !== undefined) {
      inmueble.habitaciones = p.habitaciones
      inmCambio = true
    }
    if (p.banos !== undefined) {
      inmueble.banos = p.banos
      inmCambio = true
    }
    if (p.niveles !== undefined) {
      inmueble.niveles = p.niveles
      inmCambio = true
    }
    if (p.mascotas !== undefined) {
      inmueble.mascotas = p.mascotas === '1' || p.mascotas === 'true'
      inmCambio = true
    }
    if (p.notas !== undefined) {
      inmueble.notas = p.notas
      inmCambio = true
    }
    if (inmCambio) {
      borrador = { ...borrador, inmueble }
      hayCambios = true
    }
  }

  return { borrador, hayCambios }
}

/** Parámetros de consulta a partir de una propiedad (Mi hogar → solicitar). */
export function paramsDesdePropiedad(p: {
  municipioId: string
  zona: number | null
  direccion: string
  referencias: string
  inmueble: Borrador['inmueble']
}): URLSearchParams {
  const q = new URLSearchParams()
  q.set('municipioId', p.municipioId)
  if (p.zona != null) q.set('zona', String(p.zona))
  q.set('direccion', p.direccion)
  if (p.referencias) q.set('referencias', p.referencias)
  q.set('tipo', p.inmueble.tipo)
  q.set('habitaciones', String(p.inmueble.habitaciones))
  q.set('banos', String(p.inmueble.banos))
  q.set('niveles', String(p.inmueble.niveles))
  q.set('mascotas', p.inmueble.mascotas ? '1' : '0')
  if (p.inmueble.notas) q.set('notas', p.inmueble.notas)
  return q
}