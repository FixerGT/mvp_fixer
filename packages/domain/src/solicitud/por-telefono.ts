import { z } from 'zod'
import type { ServicioCatalogo } from '../catalogo/servicios'
import { puedeActuarPorCliente } from '../cliente/cuenta'
import type { Hogar, HogarSnapshot } from '../hogar/tipos'
import { validarItems } from './carrito'
import { nuevaSolicitudSchema } from './esquemas'
import { crearSolicitud, type EventoNuevo } from './maquina'
import type { Actor, Solicitud } from './tipos'

/**
 * Solicitudes que pide el equipo a nombre de un cliente que llamó por teléfono.
 * Mismos datos y reglas que las del cliente (casa, servicio, extras, fecha y turno), con dos
 * diferencias: no lleva la aceptación del aviso (la da el cliente en su cuenta) y queda marcada
 * como «Pedida por teléfono», con el actor del equipo en la bitácora.
 */
export const nuevaSolicitudPorEquipoSchema = nuevaSolicitudSchema
  .omit({ aceptaPrivacidad: true })
  .extend({ clienteId: z.string().min(1).max(64) })

export type NuevaSolicitudPorEquipoInput = z.input<typeof nuevaSolicitudPorEquipoSchema>
export type NuevaSolicitudPorEquipo = z.output<typeof nuevaSolicitudPorEquipoSchema>

export function nuevaSolicitudPorEquipoConCatalogo(
  input: unknown,
  catalogo: readonly ServicioCatalogo[],
): { ok: true; data: NuevaSolicitudPorEquipo } | { ok: false; mensaje: string } {
  const p = nuevaSolicitudPorEquipoSchema.safeParse(input)
  if (!p.success) return { ok: false, mensaje: 'Datos inválidos' }
  const val = validarItems(p.data.items, catalogo)
  if (!val.ok) return { ok: false, mensaje: val.mensaje }
  return { ok: true, data: p.data }
}

/** Lo que se guarda de la casa en la solicitud (sin dirección). */
export function snapshotDeHogar(h: Hogar): HogarSnapshot {
  return {
    tipo: h.tipo,
    habitaciones: h.habitaciones,
    banos: h.banos,
    niveles: h.niveles,
    mascotas: h.mascotas,
    municipioId: h.ubicacion.municipioId,
    zona: h.ubicacion.zona,
  }
}

export function esPedidaPorTelefono(s: Pick<Solicitud, 'origen'>): boolean {
  return s.origen === 'telefono'
}

export type ResultadoPorTelefono =
  | { ok: true; valor: { solicitud: Solicitud; evento: EventoNuevo } }
  | { ok: false; error: { codigo: 'SIN_PERMISO'; mensaje: string } }

/** Crea la solicitud a nombre del cliente. La casa debe ser suya (lo revisa el repositorio). */
export function crearSolicitudPorTelefono(
  datos: NuevaSolicitudPorEquipo,
  ids: { id: string; codigo: string; token: string },
  ctx: { actor: Actor; ahora: string; hogarSnapshot: HogarSnapshot },
): ResultadoPorTelefono {
  if (!puedeActuarPorCliente(ctx.actor)) {
    return {
      ok: false,
      error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo puede pedir a nombre de un cliente.' },
    }
  }
  const base = crearSolicitud(datos, ids, { ...ctx, clienteId: datos.clienteId })
  const solicitud: Solicitud = { ...base.solicitud, origen: 'telefono', privacidadAceptadaEn: null }
  return {
    ok: true,
    valor: {
      solicitud,
      evento: {
        ...base.evento,
        despues: { ...base.evento.despues, origen: 'telefono', privacidadAceptadaEn: null },
      },
    },
  }
}
