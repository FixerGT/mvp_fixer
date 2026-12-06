import type { AgendaPersonal, CalificacionesPersonal } from '@fixer/data'
import { personal, type EstadoDemo } from '@fixer/data/pasos'
import { textoIcs, type Actor, type DatosEventoCalendario, type Disponibilidad, type Ganancias } from '@fixer/domain'
import { enlaceCalendario } from '../calendario/firma'
import { hogaresPrivado } from '../db/esquema'
import { falla, ok, type Dependencias, type Resultado } from './base'
import { cargarEstado, correrPaso, leerConEstado } from './estado'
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

/** La calle se pone encima del estado (que no la trae) y la regla decide si sale. */
async function conDireccion(deps: Dependencias, e: EstadoDemo): Promise<EstadoDemo> {
  const filas = await deps.conexion.db
    .select({ hogarId: hogaresPrivado.hogarId, direccion: hogaresPrivado.direccion })
    .from(hogaresPrivado)
  const calle = new Map(filas.map((f) => [f.hogarId, f.direccion]))
  return {
    ...e,
    hogares: (e.hogares ?? []).map((h) => ({
      ...h,
      privado: { ...h.privado, direccion: calle.get(h.id) ?? '' },
    })),
  }
}

async function eventosDe(
  deps: Dependencias,
  proveedorId: string,
  actor: Actor,
): Promise<Resultado<DatosEventoCalendario[]>> {
  await alDia(deps)
  const ahora = deps.reloj()
  const e = await conDireccion(deps, await cargarEstado(deps.conexion.db))
  return personal.eventosCalendarioEn(e, proveedorId, actor, ahora, deps.fixo)
}

export async function calendario(
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
  base: string,
): Promise<Resultado<{ url: string; eventos: DatosEventoCalendario[] }>> {
  if (actor.tipo === 'proveedor' && actor.id !== proveedorId) {
    return falla('SIN_PERMISO', 'Solo la propia persona puede ver esto.')
  }
  const eventos = await eventosDe(deps, proveedorId, actor)
  if (!eventos.ok) return eventos
  return ok({
    url: enlaceCalendario(deps.config.archivos.secreto, base, proveedorId, deps.ahoraReal()),
    eventos: eventos.valor,
  })
}

/** Texto ICS para el enlace firmado. Sin sesión: la firma ya dijo quién es. */
export async function textoCalendario(deps: Dependencias, proveedorId: string): Promise<Resultado<string>> {
  const eventos = await eventosDe(deps, proveedorId, {
    tipo: 'proveedor',
    id: proveedorId,
    nombre: '',
  })
  if (!eventos.ok) return eventos
  return ok(textoIcs(eventos.valor))
}
