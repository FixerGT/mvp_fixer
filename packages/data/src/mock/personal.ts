import {
  agendaDe,
  nombreMunicipio,
  vistaHogar,
  calificacionDe,
  comentariosRecientes,
  diferencias,
  disponibilidadInputSchema,
  disponibilidadPorDefecto,
  disponibleParaServicio,
  gananciasDe,
  hoyEnGuatemala,
  nombrePila,
  normalizarDisponibilidad,
  reputacionDe,
  sinSecretos,
  sumarDias,
  type Actor,
  type DatosEventoCalendario,
  type Disponibilidad,
  type DisponibilidadInput,
  type EventoNuevo,
  type FixoConfig,
  type Ganancias,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import type { AgendaPersonal, CalificacionesPersonal, ResultadoRepo } from '../repositorio'
import type { EstadoDemo } from './mock-repository'
import { REPUTACION_SEMILLA } from './semilla'

/**
 * Piezas del mock para el día a día del personal: disponibilidad y zonas, ganancias,
 * calificaciones y agenda. Funciones puras sobre el estado; las reglas y los cálculos vienen de
 * `@fixer/domain`. Solo la propia persona ve lo suyo (la disponibilidad la ve también el equipo).
 */

export interface PasoPersonal<T> {
  estado: EstadoDemo | null
  eventos: EventoNuevo[]
  resultado: ResultadoRepo<T>
}

const sinCambios = <T>(resultado: ResultadoRepo<T>): PasoPersonal<T> => ({ estado: null, eventos: [], resultado })

const NO_ENCONTRADA = { ok: false as const, error: { codigo: 'NO_ENCONTRADA' as const, mensaje: 'No encontramos a esa persona.' } }
const SOLO_ELLA = {
  ok: false as const,
  error: { codigo: 'SIN_PERMISO' as const, mensaje: 'Solo la propia persona puede ver esto.' },
}

const esEquipo = (a: Actor) => a.tipo === 'agente' || a.tipo === 'admin'
const esElla = (a: Actor, proveedorId: string) => a.tipo === 'proveedor' && a.id === proveedorId

function proveedor(e: EstadoDemo, id: string): Proveedor | null {
  return e.proveedores.find((p) => p.id === id) ?? null
}

// ---------- disponibilidad ----------

/** La guardada, o la de por defecto (lunes a sábado, los dos turnos, sus municipios). */
export function disponibilidadDe(e: EstadoDemo, p: Proveedor, ahora: string): Disponibilidad {
  return e.disponibilidades?.[p.id] ?? disponibilidadPorDefecto(p.id, p.municipios, ahora)
}

/** Disponibilidad de todo el personal, para filtrar candidatas y «Trabajos cerca». */
export function disponibilidadesEn(e: EstadoDemo, ahora: string): Record<string, Disponibilidad> {
  return Object.fromEntries(e.proveedores.map((p) => [p.id, disponibilidadDe(e, p, ahora)]))
}

/** ¿Puede trabajar esta persona en ese servicio? (pausa, día, turno, día libre y municipio). */
export function disponibleEn(
  e: EstadoDemo,
  p: Proveedor,
  s: Pick<Solicitud, 'fecha' | 'turno' | 'hogarSnapshot'>,
  ahora: string,
): boolean {
  return disponibleParaServicio(disponibilidadDe(e, p, ahora), {
    fecha: s.fecha,
    turno: s.turno,
    municipioId: s.hogarSnapshot.municipioId,
  })
}

export function obtenerDisponibilidadEn(
  e: EstadoDemo,
  proveedorId: string,
  actor: Actor,
  ahora: string,
): ResultadoRepo<Disponibilidad> {
  if (!esElla(actor, proveedorId) && !esEquipo(actor)) return SOLO_ELLA
  const p = proveedor(e, proveedorId)
  if (!p) return NO_ENCONTRADA
  return { ok: true, valor: disponibilidadDe(e, p, ahora) }
}

export function guardarDisponibilidadEn(
  e: EstadoDemo,
  input: DisponibilidadInput,
  actor: Actor,
  ahora: string,
): PasoPersonal<Disponibilidad> {
  if (actor.tipo !== 'proveedor') {
    return sinCambios({ ok: false, error: { codigo: 'SIN_PERMISO', mensaje: 'Solo la propia persona cambia su disponibilidad.' } })
  }
  const p = proveedor(e, actor.id)
  if (!p || !p.activo) return sinCambios(NO_ENCONTRADA)
  const v = disponibilidadInputSchema.safeParse(input)
  if (!v.success) {
    const campos: Record<string, string> = {}
    for (const i of v.error.issues) campos[i.path.join('.') || '_'] ??= i.message
    const mensaje = Object.values(campos)[0] ?? 'Revisa tu disponibilidad.'
    return sinCambios({ ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje, campos } })
  }
  const previa = disponibilidadDe(e, p, ahora)
  const nueva = normalizarDisponibilidad(p.id, v.data, ahora)
  const { actualizadaEn: _a, ...sinFechaPrevia } = previa
  const { actualizadaEn: _b, ...sinFechaNueva } = nueva
  const { antes, despues } = diferencias(sinFechaPrevia, sinFechaNueva)
  return {
    estado: { ...e, disponibilidades: { ...(e.disponibilidades ?? {}), [p.id]: nueva } },
    eventos: despues
      ? [{ en: ahora, actor, accion: 'cambiar_disponibilidad', entidad: 'proveedor', entidadId: p.id, antes, despues }]
      : [],
    resultado: { ok: true, valor: nueva },
  }
}

// ---------- ganancias, calificaciones y agenda (solo lectura, solo la propia persona) ----------

function soloElla<T>(e: EstadoDemo, proveedorId: string, actor: Actor, f: (p: Proveedor) => T): ResultadoRepo<T> {
  if (!esElla(actor, proveedorId)) return SOLO_ELLA
  const p = proveedor(e, proveedorId)
  if (!p) return NO_ENCONTRADA
  return { ok: true, valor: f(p) }
}

export function gananciasEn(
  e: EstadoDemo,
  proveedorId: string,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): ResultadoRepo<Ganancias> {
  return soloElla(e, proveedorId, actor, (p) => gananciasDe(p.id, e.solicitudes, hoyEnGuatemala(new Date(ahora)), config))
}

const nombreClienteEn = (e: EstadoDemo) => (clienteId: string) =>
  (e.clientes ?? []).find((c) => c.id === clienteId)?.nombre ?? null

export function calificacionesEn(
  e: EstadoDemo,
  proveedorId: string,
  actor: Actor,
  config: FixoConfig,
): ResultadoRepo<CalificacionesPersonal> {
  return soloElla(e, proveedorId, actor, (p) => ({
    // Lo que ven los clientes (con las calificaciones previas) y lo que sale de sus servicios.
    reputacion: reputacionDe(p.id, e.solicitudes, (e.reputaciones ?? REPUTACION_SEMILLA)[p.id]),
    calificacion: calificacionDe(p.id, e.solicitudes),
    comentarios: config.personal.verComentarios
      ? comentariosRecientes(p.id, e.solicitudes, nombreClienteEn(e), config.personal.comentariosRecientes)
      : [],
  }))
}

/** La solicitud sin secretos y sin el nombre completo del cliente (en el historial queda su nombre de pila). */
function paraLaAgenda(s: Solicitud): Solicitud {
  const { cliente: _cliente, ...resto } = sinSecretos(s)
  return {
    ...resto,
    historial: resto.historial.map((h) =>
      h.por.tipo === 'cliente' ? { ...h, por: { ...h.por, nombre: nombrePila(h.por.nombre) } } : h,
    ),
  }
}

export function agendaEn(
  e: EstadoDemo,
  proveedorId: string,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): ResultadoRepo<AgendaPersonal> {
  return soloElla(e, proveedorId, actor, (p) => {
    const hoy = hoyEnGuatemala(new Date(ahora))
    const hasta = sumarDias(hoy, Math.max(1, config.personal.diasAgenda) - 1)
    const nombre = nombreClienteEn(e)
    const servicios = e.solicitudes
      .filter((s) => s.proveedorId === p.id && s.fecha >= hoy && s.fecha <= hasta && s.estado !== 'cancelada')
      .map((s) => {
        const completo = nombre(s.clienteId)?.trim()
        return {
          fecha: s.fecha,
          turno: s.turno,
          solicitud: paraLaAgenda(s),
          // Solo el nombre de pila: el teléfono y el nombre completo no salen de aquí.
          cliente: completo ? nombrePila(completo) : null,
        }
      })
    return { hoy, ...agendaDe(disponibilidadDe(e, p, ahora), servicios, hoy, config.personal.diasAgenda) }
  })
}

/**
 * Eventos que esa persona puede poner en su calendario. La calle solo entra si la regla de la
 * casa ya se la muestra en este momento.
 */
export function eventosCalendarioEn(
  e: EstadoDemo,
  proveedorId: string,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): ResultadoRepo<DatosEventoCalendario[]> {
  return soloElla(e, proveedorId, actor, (p) => {
    const hoy = hoyEnGuatemala(new Date(ahora))
    const hasta = sumarDias(hoy, Math.max(1, config.personal.diasAgenda) - 1)
    const nombre = nombreClienteEn(e)
    return e.solicitudes
      .filter((s) => s.proveedorId === p.id && s.fecha >= hoy && s.fecha <= hasta && s.estado !== 'cancelada')
      .map((s) => {
        const casa = (e.hogares ?? []).find((h) => h.id === s.hogarId) ?? null
        const visible = casa
          ? vistaHogar(casa, s, { tipo: 'proveedor', id: p.id }, ahora)
          : null
        const calle = visible?.privado?.direccion.trim() ?? ''
        const zona = s.hogarSnapshot.zona
        const municipio = nombreMunicipio(s.hogarSnapshot.municipioId)
        const completo = nombre(s.clienteId)?.trim()
        const pila = completo ? nombrePila(completo) : null
        return {
          id: s.id,
          titulo: pila ? `Limpieza · ${pila}` : 'Limpieza',
          fecha: s.fecha,
          turno: s.turno,
          detalle: zona ? `Zona ${zona}, ${municipio}` : municipio,
          ...(calle ? { lugar: calle } : {}),
        }
      })
  })
}
