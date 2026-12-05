import type { AgendaPersonal, CalificacionesPersonal } from '@fixer/data'
import { personal } from '@fixer/data/pasos'
import type { Actor, Disponibilidad, Ganancias } from '@fixer/domain'
import { falla, type Dependencias, type Resultado } from './base'
import { correrPaso, leerConEstado } from './estado'
import { alDia } from './solicitudes'

/**
 * Día a día del personal: disponibilidad y zonas, ganancias, calificaciones y agenda. Los cálculos
 * son del dominio (`personal/*`). Solo la propia persona ve lo suyo; la disponibilidad la ve
 * también nuestro equipo.
 */

export const obtenerDisponibilidad = (
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
): Promise<Resultado<Disponibilidad>> =>
  leerConEstado(deps, alDia, (e, ahora) =>
    personal.obtenerDisponibilidadEn(e, proveedorId, actor, ahora),
  )

export async function guardarDisponibilidad(
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
  entrada: unknown,
): Promise<Resultado<Disponibilidad>> {
  if (typeof entrada !== 'object' || entrada === null)
    return falla('DATOS_INVALIDOS', 'Revisa tu disponibilidad.')
  // La persona de la sesión es quien cambia lo suyo: la ruta no puede apuntar a otra.
  if (actor.tipo === 'proveedor' && actor.id !== proveedorId)
    return falla('SIN_PERMISO', 'Solo la propia persona cambia su disponibilidad.')
  const ahora = deps.reloj()
  return correrPaso(deps, (e) =>
    personal.guardarDisponibilidadEn(e, entrada as never, actor, ahora),
  )
}

export const ganancias = (
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
): Promise<Resultado<Ganancias>> =>
  leerConEstado(deps, alDia, (e, ahora) =>
    personal.gananciasEn(e, proveedorId, actor, ahora, deps.fixo),
  )

export const calificaciones = (
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
): Promise<Resultado<CalificacionesPersonal>> =>
  leerConEstado(deps, alDia, (e) => personal.calificacionesEn(e, proveedorId, actor, deps.fixo))

export const agenda = (
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
): Promise<Resultado<AgendaPersonal>> =>
  leerConEstado(deps, alDia, (e, ahora) =>
    personal.agendaEn(e, proveedorId, actor, ahora, deps.fixo),
  )
