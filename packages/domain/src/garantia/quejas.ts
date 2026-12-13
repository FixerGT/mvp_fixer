import { z } from 'zod'
import type { PoliticasCliente } from '../config/politicas'
import { estadoPlazo, vencimientoAcuse, vencimientoResolucion, type EstadoPlazo } from './plazos'

/**
 * Quejas y reclamos. Se atienden por la web o por el correo de atención; de cualquier forma se
 * registran aquí para medir los plazos: acuse en 1 día hábil y resolución en 5.
 */

export const CANALES_QUEJA = ['web', 'whatsapp', 'correo', 'equipo'] as const
export type CanalQueja = (typeof CANALES_QUEJA)[number]

export interface Queja {
  id: string
  clienteId: string | null
  solicitudId: string | null
  canal: CanalQueja
  texto: string
  /** Fotos o documentos del almacén. */
  adjuntos: string[]
  creadaEn: string
  acuseEn: string | null
  resueltaEn: string | null
  resolucion: string | null
  venceAcuse: string
  venceResolucion: string
}

export const nuevaQuejaSchema = z.object({
  solicitudId: z.string().min(1).max(64).nullish(),
  texto: z.string().trim().min(10, 'Cuéntanos qué pasó').max(2_000),
  adjuntos: z.array(z.string().min(1).max(64)).max(6).default([]),
})
export type NuevaQueja = z.output<typeof nuevaQuejaSchema>

export function crearQueja(
  datos: { id: string; clienteId: string | null; canal: CanalQueja } & NuevaQueja,
  ahora: string,
  p: PoliticasCliente['garantia'],
): Queja {
  return {
    id: datos.id,
    clienteId: datos.clienteId,
    solicitudId: datos.solicitudId ?? null,
    canal: datos.canal,
    texto: datos.texto,
    adjuntos: datos.adjuntos,
    creadaEn: ahora,
    acuseEn: null,
    resueltaEn: null,
    resolucion: null,
    venceAcuse: vencimientoAcuse(ahora, p.diasHabilesAcuse),
    venceResolucion: vencimientoResolucion(ahora, p.diasHabilesResolucion),
  }
}

export function acusarQueja(q: Queja, ahora: string): Queja {
  return q.acuseEn ? q : { ...q, acuseEn: ahora }
}

export function resolverQueja(q: Queja, resolucion: string, ahora: string): { ok: true; queja: Queja } | { ok: false; mensaje: string } {
  if (q.resueltaEn) return { ok: false, mensaje: 'Esta queja ya está resuelta.' }
  const texto = resolucion.trim()
  if (texto.length < 10) return { ok: false, mensaje: 'Escribe cómo se resolvió (al menos 10 caracteres).' }
  return { ok: true, queja: { ...q, acuseEn: q.acuseEn ?? ahora, resueltaEn: ahora, resolucion: texto } }
}

export interface PlazosQueja {
  acuse: EstadoPlazo
  resolucion: EstadoPlazo
}

/** Margen de 12 horas: los plazos de queja se miden en días. */
export function plazosDeQueja(q: Queja, ahora: string): PlazosQueja {
  return {
    acuse: estadoPlazo(q.venceAcuse, q.acuseEn, ahora, 12),
    resolucion: estadoPlazo(q.venceResolucion, q.resueltaEn, ahora, 12),
  }
}

/** Las quejas que el equipo debe atender primero: vencidas y por vencer. */
export function quejasUrgentes(quejas: readonly Queja[], ahora: string): Queja[] {
  const peso = (e: EstadoPlazo) => (e === 'vencido' ? 0 : e === 'por_vencer' ? 1 : 2)
  return quejas
    .filter((q) => !q.resueltaEn)
    .map((q) => ({ q, p: plazosDeQueja(q, ahora) }))
    .filter(({ p }) => p.acuse === 'vencido' || p.acuse === 'por_vencer' || p.resolucion === 'vencido' || p.resolucion === 'por_vencer')
    .sort((a, b) => Math.min(peso(a.p.acuse), peso(a.p.resolucion)) - Math.min(peso(b.p.acuse), peso(b.p.resolucion)) || a.q.venceResolucion.localeCompare(b.q.venceResolucion))
    .map(({ q }) => q)
}
