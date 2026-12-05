import type { TurnoId } from '../catalogo/turnos'
import type { FixoConfig } from '../config/fixo.config'
import type { HogarSnapshot } from '../hogar/tipos'
import { perfilPublico, type PerfilPersonal, type ReputacionBase } from '../personal/reputacion'
import { buscarChoque } from '../reglas/choques'
import { sumarHoras } from '../util/tiempo'
import { modoDe } from './modos'
import type { ItemSolicitud, Proveedor, Solicitud } from './tipos'

/**
 * Modo «Con ofertas» (estilo InDrive, para limpieza):
 *  - el cliente publica el trabajo (casa, servicio, fecha, turno y, si quiere, un precio sugerido);
 *  - el personal verificado que atiende esa zona y está libre ese turno lo ve en «Trabajos cerca»,
 *    sin dirección ni datos del cliente, y manda una oferta (precio y un comentario corto);
 *  - el cliente compara y elige una antes de que venza; al elegir, el precio queda aceptado
 *    y la persona elegida se asigna en cuanto el pago y la casa estén verificados.
 * Plazos, límites, comisión y qué pasa si nadie oferta: `FIXO_CONFIG.modos.ofertas`.
 */

export type EstadoOferta = 'vigente' | 'retirada' | 'elegida' | 'descartada'
export type EstadoOfertaVisible = EstadoOferta | 'vencida'

export interface Oferta {
  id: string
  proveedorId: string
  montoCentavos: number
  comentario: string
  creadaEn: string
  venceEn: string
  estado: EstadoOferta
  /** Cuándo se retiró, se eligió o se descartó. */
  cerradaEn: string | null
}

export type ResultadoPublicacion = 'elegida' | 'sin_ofertas' | 'paso_a_rapido'

export interface Publicacion {
  /** Hasta cuándo recibe ofertas. */
  abiertaHasta: string
  precioSugeridoCentavos: number | null
  ofertas: Oferta[]
  elegidaId: string | null
  /** null mientras sigue abierta o hay ofertas por elegir. */
  resultado: ResultadoPublicacion | null
  cerradaEn: string | null
}

/** Medianoche (hora de Guatemala) del día del servicio: nada de ofertas a partir de ahí. */
function inicioDelDia(fecha: string): string {
  return `${fecha}T06:00:00.000Z`
}

const menor = (a: string, b: string) => (a < b ? a : b)

export function nuevaPublicacion(
  fecha: string,
  ahora: string,
  precioSugeridoCentavos: number | null,
  config: FixoConfig,
): Publicacion {
  return {
    abiertaHasta: menor(sumarHoras(ahora, config.modos.ofertas.horasPublicacion), inicioDelDia(fecha)),
    precioSugeridoCentavos: config.modos.ofertas.permitirPrecioSugerido ? precioSugeridoCentavos : null,
    ofertas: [],
    elegidaId: null,
    resultado: null,
    cerradaEn: null,
  }
}

export function estadoOferta(o: Oferta, ahora: string): EstadoOfertaVisible {
  if (o.estado === 'vigente' && ahora > o.venceEn) return 'vencida'
  return o.estado
}

/** Ofertas que el cliente todavía puede elegir. */
export function ofertasVivas(p: Publicacion, ahora: string): Oferta[] {
  return p.ofertas.filter((o) => estadoOferta(o, ahora) === 'vigente')
}

/** ¿Recibe ofertas nuevas ahora? */
export function publicacionAbierta(s: Solicitud, ahora: string): boolean {
  const p = s.publicacion
  return (
    modoDe(s) === 'ofertas' &&
    s.estado === 'solicitada' &&
    p != null &&
    p.resultado == null &&
    ahora <= p.abiertaHasta
  )
}

/** Lo que recibe la persona después de la comisión de Fixer. */
export function netoParaPersonal(montoCentavos: number, config: FixoConfig): number {
  return Math.round((montoCentavos * (100 - config.modos.ofertas.comisionPorcentaje)) / 100)
}

export interface FalloOferta {
  codigo:
    | 'PUBLICACION_CERRADA'
    | 'LIMITE_OFERTAS'
    | 'PRECIO_FUERA_DE_RANGO'
    | 'PROVEEDOR_FUERA_DE_ZONA'
    | 'PROVEEDOR_INVALIDO'
    | 'CHOQUE_DE_HORARIO'
  mensaje: string
}

/** ¿Puede esta persona mandar esta oferta? Devuelve el motivo si no. */
export function revisarNuevaOferta(
  s: Solicitud,
  p: Proveedor | undefined,
  montoCentavos: number,
  ahora: string,
  config: FixoConfig,
  solicitudes: readonly Solicitud[],
): FalloOferta | null {
  const c = config.modos.ofertas
  if (!publicacionAbierta(s, ahora) || !s.publicacion)
    return { codigo: 'PUBLICACION_CERRADA', mensaje: 'Este trabajo ya no recibe ofertas.' }
  if (!p || !p.activo || !p.identidadVerificadaEn)
    return { codigo: 'PROVEEDOR_INVALIDO', mensaje: 'Solo el personal activo y verificado puede ofertar.' }
  if (!p.municipios.includes(s.hogarSnapshot.municipioId))
    return { codigo: 'PROVEEDOR_FUERA_DE_ZONA', mensaje: 'Este trabajo está fuera de tus zonas.' }
  const choque = buscarChoque(p.id, s.fecha, s.turno, solicitudes, s.id)
  if (choque)
    return { codigo: 'CHOQUE_DE_HORARIO', mensaje: 'Ya tienes un servicio en esa fecha y turno.' }
  const pub = s.publicacion
  const mias = pub.ofertas.filter((o) => o.proveedorId === p.id)
  if (mias.some((o) => estadoOferta(o, ahora) === 'vigente'))
    return { codigo: 'LIMITE_OFERTAS', mensaje: 'Ya tienes una oferta en este trabajo. Retírala para mandar otra.' }
  if (mias.length >= c.maxOfertasPorPersona)
    return { codigo: 'LIMITE_OFERTAS', mensaje: 'Ya no puedes mandar más ofertas a este trabajo.' }
  if (ofertasVivas(pub, ahora).length >= c.maxOfertasPorSolicitud)
    return { codigo: 'LIMITE_OFERTAS', mensaje: 'Este trabajo ya tiene suficientes ofertas.' }
  if (montoCentavos < c.precioMinimoCentavos || montoCentavos > c.precioMaximoCentavos)
    return { codigo: 'PRECIO_FUERA_DE_RANGO', mensaje: 'Ese precio está fuera del rango permitido.' }
  return null
}

export function nuevaOferta(
  s: Solicitud,
  proveedorId: string,
  montoCentavos: number,
  comentario: string,
  ahora: string,
  config: FixoConfig,
): Oferta {
  const n = (s.publicacion?.ofertas.length ?? 0) + 1
  return {
    id: `of-${n}`,
    proveedorId,
    montoCentavos,
    comentario,
    creadaEn: ahora,
    venceEn: menor(sumarHoras(ahora, config.modos.ofertas.horasVigenciaOferta), inicioDelDia(s.fecha)),
    estado: 'vigente',
    cerradaEn: null,
  }
}

/**
 * Publicaciones que ya cerraron sin que el cliente eligiera: pasó el plazo y no queda ninguna
 * oferta por elegir. Se cierran al leer (como los demás vencimientos).
 */
export function publicacionesPorCerrar(solicitudes: readonly Solicitud[], ahora: string): Solicitud[] {
  return solicitudes.filter((s) => {
    const p = s.publicacion
    if (modoDe(s) !== 'ofertas' || s.estado !== 'solicitada' || !p || p.resultado != null) return false
    return ahora > p.abiertaHasta && ofertasVivas(p, ahora).length === 0
  })
}

/** Persona elegida que falta asignar (cuando el pago y la casa lo permitan). */
export function elegidaPorAsignar(s: Solicitud): string | null {
  const p = s.publicacion
  if (modoDe(s) !== 'ofertas' || s.estado !== 'confirmada' || s.proveedorId || !p?.elegidaId) return null
  return p.ofertas.find((o) => o.id === p.elegidaId)?.proveedorId ?? null
}

// ---------- lo que ve cada quien ----------

/**
 * Un trabajo tal como lo ve el personal antes de que lo asignen: sin dirección, sin pin, sin
 * datos del cliente, sin notas y sin las ofertas de otras personas. Solo municipio y zona,
 * servicio, fecha, turno y tamaño de la casa.
 */
export interface TrabajoVisible {
  solicitudId: string
  codigo: string
  items: ItemSolicitud[]
  fecha: string
  turno: TurnoId
  casa: HogarSnapshot
  modo: 'ofertas' | 'rapido'
  /** Ofertas: precio que sugiere el cliente (si lo puso). */
  precioSugeridoCentavos: number | null
  /** Ofertas: hasta cuándo recibe ofertas. */
  abiertaHasta: string | null
  /** Ofertas: las de esta persona (vigentes, retiradas, etc.). */
  misOfertas: Array<Omit<Oferta, 'proveedorId'> & { estadoVisible: EstadoOfertaVisible }>
  /** Fixer elige: el servicio que se le ofreció a esta persona y hasta cuándo puede responder. */
  ofrecimiento: { venceEn: string; montoCentavos: number | null } | null
}

export function vistaTrabajo(s: Solicitud, proveedorId: string, ahora: string): TrabajoVisible {
  const pub = s.publicacion
  const ofrecida = s.ofrecimiento?.proveedorId === proveedorId ? s.ofrecimiento : null
  return {
    solicitudId: s.id,
    codigo: s.codigo,
    items: s.items.map((i) => ({ ...i })),
    fecha: s.fecha,
    turno: s.turno,
    casa: { ...s.hogarSnapshot },
    modo: modoDe(s),
    precioSugeridoCentavos: pub?.precioSugeridoCentavos ?? null,
    abiertaHasta: pub?.abiertaHasta ?? null,
    misOfertas: (pub?.ofertas ?? [])
      .filter((o) => o.proveedorId === proveedorId)
      .map(({ proveedorId: _p, ...o }) => ({ ...o, estadoVisible: estadoOferta({ ...o, proveedorId }, ahora) })),
    ofrecimiento: ofrecida
      ? { venceEn: ofrecida.venceEn, montoCentavos: s.cotizaciones.find((c) => c.vigente)?.montoCentavos ?? null }
      : null,
  }
}

/**
 * «Trabajos cerca»: publicaciones abiertas en las zonas de la persona, en turnos en que está
 * libre. También las que ya ofertó, para que vea cómo va su oferta.
 */
export function trabajosCercaPara(
  p: Proveedor,
  solicitudes: readonly Solicitud[],
  ahora: string,
): TrabajoVisible[] {
  if (!p.activo || !p.identidadVerificadaEn) return []
  return solicitudes
    .filter((s) => {
      // Si la eligieron, lo sigue viendo hasta que quede asignada (después está en sus servicios).
      if (elegidaPorAsignar(s) === p.id) return true
      if (modoDe(s) !== 'ofertas' || s.estado !== 'solicitada' || !s.publicacion) return false
      const ofertoAqui = s.publicacion.ofertas.some((o) => o.proveedorId === p.id)
      if (ofertoAqui) return s.publicacion.resultado == null
      return (
        publicacionAbierta(s, ahora) &&
        p.municipios.includes(s.hogarSnapshot.municipioId) &&
        !buscarChoque(p.id, s.fecha, s.turno, solicitudes, s.id)
      )
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.turno.localeCompare(b.turno))
    .map((s) => vistaTrabajo(s, p.id, ahora))
}

/** Servicios que Fixer le está ofreciendo a esta persona en «Fixer elige». */
export function ofrecimientosPara(
  proveedorId: string,
  solicitudes: readonly Solicitud[],
  ahora: string,
): TrabajoVisible[] {
  return solicitudes
    .filter(
      (s) =>
        s.estado === 'confirmada' &&
        s.ofrecimiento?.proveedorId === proveedorId &&
        ahora <= s.ofrecimiento.venceEn,
    )
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((s) => vistaTrabajo(s, proveedorId, ahora))
}

/** Una oferta tal como la ve el cliente (o el equipo): con el perfil público de quien la manda. */
export interface OfertaVisible {
  id: string
  montoCentavos: number
  comentario: string
  creadaEn: string
  venceEn: string
  estado: EstadoOfertaVisible
  perfil: PerfilPersonal
}

/** Ofertas para comparar: primero las que se pueden elegir, de menor a mayor precio. */
export function ofertasVisibles(
  s: Solicitud,
  proveedores: readonly Proveedor[],
  solicitudes: readonly Solicitud[],
  ahora: string,
  reputaciones: Readonly<Record<string, ReputacionBase>> = {},
): OfertaVisible[] {
  const orden: Record<EstadoOfertaVisible, number> = {
    elegida: 0,
    vigente: 1,
    vencida: 2,
    descartada: 3,
    retirada: 4,
  }
  return (s.publicacion?.ofertas ?? [])
    .flatMap((o) => {
      const p = proveedores.find((x) => x.id === o.proveedorId)
      if (!p) return []
      return [
        {
          id: o.id,
          montoCentavos: o.montoCentavos,
          comentario: o.comentario,
          creadaEn: o.creadaEn,
          venceEn: o.venceEn,
          estado: estadoOferta(o, ahora),
          perfil: perfilPublico(p, solicitudes, reputaciones[p.id]),
        },
      ]
    })
    .sort((a, b) => orden[a.estado] - orden[b.estado] || a.montoCentavos - b.montoCentavos)
}
