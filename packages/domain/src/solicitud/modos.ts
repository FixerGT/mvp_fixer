import type { FixoConfig, ModoPedido } from '../config/fixo.config'
import { disponibleParaServicio, type Disponibilidad } from '../personal/disponibilidad'
import { reputacionDe, type Reputacion, type ReputacionBase } from '../personal/reputacion'
import { buscarChoque } from '../reglas/choques'
import { sumarHoras } from '../util/tiempo'
import type { Proveedor, Solicitud } from './tipos'

/**
 * Cómo se elige a la persona que va (decisión de Edgar, en `FIXO_CONFIG.modos`):
 *  - `rapido` («Fixer elige»): el equipo cotiza como siempre; cuando el pago y la casa están
 *    verificados, Fixer ofrece el servicio a la mejor persona disponible (primero la favorita
 *    del cliente). Esa persona acepta o rechaza dentro de un plazo; si rechaza o no responde,
 *    se ofrece a la siguiente y, al llegar al máximo, vuelve al equipo.
 *  - `ofertas`: el cliente publica el trabajo y el personal de la zona manda ofertas
 *    (reglas en `ofertas.ts`).
 * Las solicitudes viejas, sin `modo`, son `rapido`.
 */
export type ModoSolicitud = ModoPedido

export const MODOS: readonly ModoSolicitud[] = ['rapido', 'ofertas']

export const ETIQUETA_MODO: Record<ModoSolicitud, string> = {
  rapido: 'Fixer elige',
  ofertas: 'Con ofertas',
}

export function modoDe(s: Pick<Solicitud, 'modo'>): ModoSolicitud {
  return s.modo ?? 'rapido'
}

/** Modo de una solicitud nueva: el que pide el cliente, o el predeterminado. Debe estar disponible. */
export function resolverModo(
  pedido: ModoSolicitud | undefined,
  config: FixoConfig,
): { ok: true; valor: ModoSolicitud } | { ok: false; mensaje: string } {
  const modo = pedido ?? config.modos.predeterminado
  if (!config.modos.disponibles.includes(modo)) {
    return { ok: false, mensaje: 'Esa forma de pedir no está disponible por ahora.' }
  }
  return { ok: true, valor: modo }
}

/**
 * Lo que el cliente pide sobre la persona y el precio, ajustado a lo que Edgar habilitó:
 * el modo disponible, la favorita solo en «Fixer elige» (si está permitido) y el precio
 * sugerido solo en «Con ofertas», dentro del rango.
 */
export function normalizarPedido(
  datos: { modo?: ModoSolicitud; personaPreferidaId?: string | null; precioSugeridoCentavos?: number | null },
  config: FixoConfig,
):
  | {
      ok: true
      valor: { modo: ModoSolicitud; personaPreferidaId: string | null; precioSugeridoCentavos: number | null }
    }
  | { ok: false; mensaje: string } {
  const m = resolverModo(datos.modo, config)
  if (!m.ok) return m
  const o = config.modos.ofertas
  const precio = m.valor === 'ofertas' && o.permitirPrecioSugerido ? (datos.precioSugeridoCentavos ?? null) : null
  if (precio != null && (precio < o.precioMinimoCentavos || precio > o.precioMaximoCentavos)) {
    return { ok: false, mensaje: 'El precio sugerido está fuera del rango permitido.' }
  }
  const persona =
    m.valor === 'rapido' && config.modos.rapido.permitirFavorita ? (datos.personaPreferidaId ?? null) : null
  return { ok: true, valor: { modo: m.valor, personaPreferidaId: persona, precioSugeridoCentavos: precio } }
}

/** Servicio ofrecido a una persona en «Fixer elige», esperando su respuesta. */
export interface Ofrecimiento {
  proveedorId: string
  en: string
  venceEn: string
  /** 1 = primera persona a la que se ofrece. */
  intento: number
}

export interface RespuestaOfrecimiento {
  proveedorId: string
  ofrecidoEn: string
  respondidoEn: string
  resultado: 'aceptado' | 'rechazado' | 'vencido'
  motivo: string | null
}

/** El cliente pidió que cambiemos a la persona asignada. Lo resuelve el equipo. */
export interface CambioPersona {
  motivo: string
  en: string
  anteriorId: string
}

export interface Candidata {
  proveedor: Proveedor
  reputacion: Reputacion
  favorita: boolean
}

export interface DatosCandidatas {
  proveedores: readonly Proveedor[]
  solicitudes: readonly Solicitud[]
  reputaciones?: Readonly<Record<string, ReputacionBase>>
  /**
   * Disponibilidad de cada persona (la guardada o la de por defecto). Si viene, quedan fuera
   * quienes están en pausa o no trabajan ese día, turno o municipio. Si falta, no se revisa.
   */
  disponibilidades?: Readonly<Record<string, Disponibilidad>>
}

/** ¿Trabaja esa persona el día, turno y municipio del servicio? Sin datos de disponibilidad, sí. */
export function disponibleSegun(
  disponibilidades: DatosCandidatas['disponibilidades'],
  proveedorId: string,
  s: Pick<Solicitud, 'fecha' | 'turno' | 'hogarSnapshot'>,
): boolean {
  const d = disponibilidades?.[proveedorId]
  if (!d) return true
  return disponibleParaServicio(d, { fecha: s.fecha, turno: s.turno, municipioId: s.hogarSnapshot.municipioId })
}

/** Personas a las que ya se les ofreció este servicio, o que el cliente pidió cambiar. */
function yaDescartadas(s: Solicitud): Set<string> {
  const fuera = new Set((s.ofrecimientos ?? []).filter((o) => o.resultado !== 'aceptado').map((o) => o.proveedorId))
  if (s.cambioPersona) fuera.add(s.cambioPersona.anteriorId)
  if (s.proveedorId) fuera.add(s.proveedorId)
  return fuera
}

/**
 * Quién puede ir, de mejor a peor: atiende la zona, está activa, trabaja ese día y turno (y no
 * está en pausa), no tiene otro servicio a esa hora y no lo rechazó antes. Primero la favorita del cliente; luego mejor calificación y más
 * servicios hechos.
 */
export function candidatasRapido(s: Solicitud, datos: DatosCandidatas): Candidata[] {
  const fuera = yaDescartadas(s)
  const preferida = s.personaPreferidaId ?? null
  return datos.proveedores
    .filter(
      (p) =>
        p.activo &&
        !fuera.has(p.id) &&
        p.municipios.includes(s.hogarSnapshot.municipioId) &&
        disponibleSegun(datos.disponibilidades, p.id, s) &&
        !buscarChoque(p.id, s.fecha, s.turno, datos.solicitudes, s.id),
    )
    .map((proveedor) => ({
      proveedor,
      reputacion: reputacionDe(proveedor.id, datos.solicitudes, datos.reputaciones?.[proveedor.id]),
      favorita: proveedor.id === preferida,
    }))
    .sort(
      (a, b) =>
        Number(b.favorita) - Number(a.favorita) ||
        (b.reputacion.promedio ?? -1) - (a.reputacion.promedio ?? -1) ||
        b.reputacion.serviciosHechos - a.reputacion.serviciosHechos ||
        a.proveedor.nombre.localeCompare(b.proveedor.nombre),
    )
}

/** A quién ofrecer ahora, o null si no queda nadie o ya se llegó al máximo de intentos. */
export function siguienteCandidata(s: Solicitud, datos: DatosCandidatas, config: FixoConfig): string | null {
  const intentos = (s.ofrecimientos ?? []).filter((o) => o.resultado !== 'aceptado').length
  if (intentos >= config.modos.rapido.maxOfrecimientos) return null
  return candidatasRapido(s, datos)[0]?.proveedor.id ?? null
}

export function nuevoOfrecimiento(
  s: Solicitud,
  proveedorId: string,
  ahora: string,
  config: FixoConfig,
): Ofrecimiento {
  const previos = (s.ofrecimientos ?? []).filter((o) => o.resultado !== 'aceptado').length
  return {
    proveedorId,
    en: ahora,
    venceEn: sumarHoras(ahora, config.modos.rapido.minutosParaResponder / 60),
    intento: previos + 1,
  }
}

export function ofrecimientoVencido(s: Solicitud, ahora: string): boolean {
  return s.ofrecimiento != null && ahora > s.ofrecimiento.venceEn
}

/** Solicitudes con un servicio ofrecido que nadie respondió a tiempo (se vencen al leer). */
export function ofrecimientosPorVencer(solicitudes: readonly Solicitud[], ahora: string): Solicitud[] {
  return solicitudes.filter((s) => s.estado === 'confirmada' && ofrecimientoVencido(s, ahora))
}

/**
 * Cómo va la búsqueda de persona en «Fixer elige»:
 *  - `por_ofrecer`: listo para ofrecer (nadie lo ha visto todavía);
 *  - `ofrecida`: esperando respuesta;
 *  - `sin_respuesta`: nadie aceptó; vuelve al equipo;
 *  - `asignada`: ya hay persona.
 */
export type SituacionRapido = 'por_ofrecer' | 'ofrecida' | 'sin_respuesta' | 'asignada'

export function situacionRapido(s: Solicitud): SituacionRapido {
  if (s.proveedorId) return 'asignada'
  if (s.ofrecimiento) return 'ofrecida'
  const rechazos = (s.ofrecimientos ?? []).filter((o) => o.resultado !== 'aceptado').length
  return rechazos > 0 ? 'sin_respuesta' : 'por_ofrecer'
}

/** Respuesta que se guarda al cerrar un ofrecimiento. */
export function respuestaOfrecimiento(
  o: Ofrecimiento,
  resultado: RespuestaOfrecimiento['resultado'],
  ahora: string,
  motivo: string | null,
): RespuestaOfrecimiento {
  return { proveedorId: o.proveedorId, ofrecidoEn: o.en, respondidoEn: ahora, resultado, motivo }
}
