import {
  FIXO_CONFIG,
  armarCalendario,
  avisoParaReenviar,
  calcularReporte,
  fichaCliente,
  filtroReporteValido,
  hogarVerificado,
  puedeReenviarAviso,
  puedeVerFichaCliente,
  rangoValido,
  sinSecretos,
  sugerirPersonas,
  type Actor,
  type AvisoNuevo,
  type CalendarioDespacho,
  type EventoNuevo,
  type FichaCliente,
  type FiltroReporte,
  type FixoConfig,
  type ReporteOperacion,
} from '@fixer/domain'
import type { RangoFechas, ResultadoRepo, SugerenciaVisible } from '../repositorio'
import type { EstadoDemo } from './mock-repository'
import { reputacionesDe } from './modos'

/**
 * Piezas del mock para la operación del equipo: asignación sugerida, calendario de despacho,
 * ficha del cliente, reportes y reenviar avisos. Funciones puras sobre el estado: las reglas y
 * los cálculos vienen de `@fixer/domain`; la clase solo las conecta y guarda.
 */

const SOLO_EQUIPO = {
  ok: false as const,
  error: { codigo: 'SIN_PERMISO' as const, mensaje: 'Solo nuestro equipo puede ver esto.' },
}

const NO_ENCONTRADA = (mensaje: string) => ({ ok: false as const, error: { codigo: 'NO_ENCONTRADA' as const, mensaje } })

const esEquipo = (a: Actor) => a.tipo === 'agente' || a.tipo === 'admin'

export function sugerenciasEn(
  e: EstadoDemo,
  solicitudId: string,
  actor: Actor,
  config: FixoConfig = FIXO_CONFIG,
): ResultadoRepo<SugerenciaVisible[]> {
  if (!esEquipo(actor)) return SOLO_EQUIPO
  const s = e.solicitudes.find((x) => x.id === solicitudId)
  if (!s) return NO_ENCONTRADA('No encontramos la solicitud.')
  const lista = sugerirPersonas(
    s,
    {
      proveedores: e.proveedores,
      solicitudes: e.solicitudes,
      reputaciones: reputacionesDe(e),
      disponibilidades: e.disponibilidades,
    },
    config.asignacion.pesos,
  )
  return {
    ok: true,
    valor: lista.map((x) => ({
      proveedorId: x.proveedor.id,
      nombre: x.proveedor.nombre,
      foto: x.proveedor.foto,
      reputacion: x.reputacion,
      favorita: x.favorita,
      apta: x.apta,
      puntaje: x.puntaje,
      cargaDelDia: x.cargaDelDia,
      motivos: x.motivos,
    })),
  }
}

export function calendarioEn(
  e: EstadoDemo,
  rango: RangoFechas,
  actor: Actor,
  config: FixoConfig = FIXO_CONFIG,
): ResultadoRepo<CalendarioDespacho> {
  if (!esEquipo(actor)) return SOLO_EQUIPO
  if (!rangoValido(rango.desde, rango.hasta)) {
    return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Elige un rango de hasta 31 días.', campos: {} } }
  }
  const hogaresVerificados = Object.fromEntries((e.hogares ?? []).map((h) => [h.id, hogarVerificado(h)]))
  const cal = armarCalendario(
    rango,
    {
      proveedores: e.proveedores,
      solicitudes: e.solicitudes.map(sinSecretos),
      disponibilidades: e.disponibilidades,
      hogaresVerificados,
    },
    config,
  )
  return { ok: true, valor: cal }
}

export function fichaClienteEn(e: EstadoDemo, clienteId: string, actor: Actor): ResultadoRepo<FichaCliente> {
  if (!puedeVerFichaCliente(actor)) return SOLO_EQUIPO
  const cliente = (e.clientes ?? []).find((c) => c.id === clienteId)
  if (!cliente) return NO_ENCONTRADA('No encontramos al cliente.')
  return {
    ok: true,
    valor: fichaCliente({
      cliente,
      hogares: (e.hogares ?? []).filter((h) => h.clienteId === clienteId),
      solicitudes: e.solicitudes.filter((s) => s.clienteId === clienteId),
      proveedores: e.proveedores,
      favoritas: e.favoritas?.[clienteId] ?? [],
      recurrencias: (e.recurrencias ?? []).filter((r) => r.clienteId === clienteId),
    }),
  }
}

export function reporteEn(e: EstadoDemo, filtro: FiltroReporte, actor: Actor): ResultadoRepo<ReporteOperacion> {
  if (!esEquipo(actor)) return SOLO_EQUIPO
  if (!filtroReporteValido(filtro)) {
    return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa las fechas del reporte.', campos: {} } }
  }
  return { ok: true, valor: calcularReporte(e.solicitudes, filtro) }
}

/** El aviso que toca reenviar y su evento de bitácora (sin teléfono ni texto). */
export function reenviarAvisoEn(
  e: EstadoDemo,
  solicitudId: string,
  actor: Actor,
  ahora: string,
): { ok: true; aviso: AvisoNuevo; evento: EventoNuevo } | Extract<ResultadoRepo<never>, { ok: false }> {
  if (!puedeReenviarAviso(actor)) return SOLO_EQUIPO
  const s = e.solicitudes.find((x) => x.id === solicitudId)
  if (!s) return NO_ENCONTRADA('No encontramos la solicitud.')
  const personal = e.proveedores.find((p) => p.id === s.proveedorId)?.nombre ?? null
  const aviso = avisoParaReenviar(s, personal)
  if (!aviso) {
    return {
      ok: false,
      error: { codigo: 'ESTADO_INVALIDO', mensaje: 'En este paso no hay un aviso para reenviar al cliente.' },
    }
  }
  return {
    ok: true,
    aviso,
    evento: {
      en: ahora,
      actor,
      accion: 'aviso_reenviado',
      entidad: 'solicitud',
      entidadId: s.id,
      antes: null,
      despues: { tipo: aviso.tipo },
    },
  }
}
