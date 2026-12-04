import { pedidoRapido } from '@fixer/data/pasos'
import type {
  Actor,
  CambioRecurrencia,
  Favorita,
  PreferenciaHogar,
  Recurrencia,
} from '@fixer/domain'
import { z } from 'zod'
import { falla, type Dependencias, type Resultado } from './base'
import { correrPaso, leerConEstado } from './estado'
import { alDia } from './solicitudes'

/**
 * Pedir en 1 toque: «limpieza de siempre» por casa, favoritas y limpiezas fijas. Las reglas son
 * del dominio; las visitas de cada limpieza fija se crean al leer (`alDia`).
 */

const puedeVer = (actor: Actor, clienteId: string) =>
  actor.tipo === 'agente' ||
  actor.tipo === 'admin' ||
  (actor.tipo === 'cliente' && actor.id === clienteId)

const esObjeto = (v: unknown) => typeof v === 'object' && v !== null

export async function preferencias(
  deps: Dependencias,
  actor: Actor,
  clienteId: string,
): Promise<PreferenciaHogar[]> {
  if (!puedeVer(actor, clienteId)) return []
  return leerConEstado(deps, alDia, (e) => pedidoRapido.preferenciasEn(e, clienteId))
}

export async function guardarPreferencia(
  deps: Dependencias,
  actor: Actor,
  hogarId: string,
  entrada: unknown,
): Promise<Resultado<PreferenciaHogar>> {
  if (!esObjeto(entrada)) return falla('DATOS_INVALIDOS', 'Revisa la limpieza de siempre.')
  const ahora = deps.reloj()
  return correrPaso(deps, (e) =>
    pedidoRapido.guardarPreferenciaEn(e, hogarId, entrada as never, actor, ahora),
  )
}

export async function favoritas(
  deps: Dependencias,
  actor: Actor,
  clienteId: string,
): Promise<Favorita[]> {
  if (!puedeVer(actor, clienteId)) return []
  return leerConEstado(deps, alDia, (e) => pedidoRapido.favoritasEn(e, clienteId))
}

export async function marcarFavorita(
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
): Promise<Resultado<Favorita[]>> {
  await alDia(deps)
  const ahora = deps.reloj()
  return correrPaso(deps, (e) =>
    pedidoRapido.marcarFavoritaEn(e, proveedorId, actor, ahora, deps.fixo),
  )
}

export async function quitarFavorita(
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
): Promise<Resultado<Favorita[]>> {
  const ahora = deps.reloj()
  return correrPaso(deps, (e) => pedidoRapido.quitarFavoritaEn(e, proveedorId, actor, ahora))
}

export async function crearRecurrencia(
  deps: Dependencias,
  actor: Actor,
  entrada: unknown,
): Promise<Resultado<Recurrencia>> {
  if (!esObjeto(entrada)) return falla('DATOS_INVALIDOS', 'Revisa los datos de la limpieza fija.')
  const ahora = deps.reloj()
  const id = deps.generarId()
  return correrPaso(deps, (e) =>
    pedidoRapido.crearRecurrenciaEn(e, entrada as never, actor, { ahora, id, config: deps.fixo }),
  )
}

export async function recurrencias(
  deps: Dependencias,
  actor: Actor,
  clienteId: string,
): Promise<Recurrencia[]> {
  if (!puedeVer(actor, clienteId)) return []
  return leerConEstado(deps, alDia, (e) => pedidoRapido.recurrenciasEn(e, clienteId))
}

const cambioSchema = z.object({ cambio: z.enum(['pausar', 'reanudar', 'cancelar']) })

export async function cambiarRecurrencia(
  deps: Dependencias,
  actor: Actor,
  id: string,
  entrada: unknown,
): Promise<Resultado<Recurrencia>> {
  const p = cambioSchema.safeParse(entrada)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Elige qué quieres hacer con tu limpieza fija.')
  await alDia(deps)
  const ahora = deps.reloj()
  return correrPaso(deps, (e) =>
    pedidoRapido.cambiarRecurrenciaEn(e, id, p.data.cambio as CambioRecurrencia, actor, ahora),
  )
}
