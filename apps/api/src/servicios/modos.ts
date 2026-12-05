import type { CandidataVisible } from '@fixer/data'
import { modos } from '@fixer/data/pasos'
import type { Actor, OfertaVisible, PerfilPersonal, TrabajoVisible } from '@fixer/domain'
import { z } from 'zod'
import { falla, type Dependencias, type Resultado } from './base'
import { correrPaso, leerConEstado } from './estado'
import { alDia } from './solicitudes'

/**
 * «Fixer elige» y «Con ofertas». Las reglas son del dominio (`modos.ts` y `ofertas.ts` de
 * `@fixer/domain`, por los pasos de `@fixer/data/pasos`); aquí solo se lee, se llama y se guarda.
 * Los vencimientos corren al leer (`alDia`), como el mock.
 */

const ofertaSchema = z.object({
  montoCentavos: z.number().int().min(0).max(100_000_000),
  comentario: z.string().max(1000).optional(),
})

const respuestaSchema = z.object({
  acepta: z.boolean(),
  motivo: z.string().max(1000).optional(),
})

export const trabajosCerca = (deps: Dependencias, actor: Actor): Promise<TrabajoVisible[]> =>
  leerConEstado(deps, alDia, (e, ahora) => modos.trabajosCercaEn(e, actor, ahora))

export const ofrecimientos = (deps: Dependencias, actor: Actor): Promise<TrabajoVisible[]> =>
  leerConEstado(deps, alDia, (e, ahora) => modos.ofrecimientosEn(e, actor, ahora))

export async function ofertar(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
  entrada: unknown,
): Promise<Resultado<TrabajoVisible>> {
  const p = ofertaSchema.safeParse(entrada)
  if (!p.success)
    return falla('DATOS_INVALIDOS', 'Revisa tu oferta.', { montoCentavos: 'Revisa el precio.' })
  await alDia(deps)
  const ahora = deps.reloj()
  return correrPaso(deps, (e) => modos.ofertarEn(e, solicitudId, p.data, actor, ahora, deps.fixo))
}

export async function retirarOferta(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
  ofertaId: string,
): Promise<Resultado<TrabajoVisible>> {
  await alDia(deps)
  const ahora = deps.reloj()
  return correrPaso(deps, (e) =>
    modos.retirarOfertaEn(e, solicitudId, ofertaId, actor, ahora, deps.fixo),
  )
}

export async function responderOfrecimiento(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
  entrada: unknown,
): Promise<Resultado<{ asignada: boolean }>> {
  const p = respuestaSchema.safeParse(entrada)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Revisa tu respuesta.')
  await alDia(deps)
  const ahora = deps.reloj()
  return correrPaso(deps, (e) =>
    modos.responderOfrecimientoEn(e, solicitudId, p.data, actor, ahora, deps.fixo),
  )
}

export const ofertas = (
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<Resultado<OfertaVisible[]>> =>
  leerConEstado(deps, alDia, (e, ahora) => modos.ofertasEn(e, solicitudId, actor, ahora))

export const candidatas = (
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<Resultado<CandidataVisible[]>> =>
  leerConEstado(deps, alDia, (e, ahora) => modos.candidatasEn(e, solicitudId, actor, ahora))

export const perfiles = (deps: Dependencias, ids: string[]): Promise<PerfilPersonal[]> =>
  leerConEstado(deps, alDia, (e) => modos.perfilesEn(e, ids.slice(0, 50)))
