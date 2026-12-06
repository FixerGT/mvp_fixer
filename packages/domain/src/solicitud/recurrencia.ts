import { z } from 'zod'
import { TURNO_IDS, type TurnoId } from '../catalogo/turnos'
import type { FixoConfig } from '../config/fixo.config'
import { FECHA_RE, sumarDias } from '../util/tiempo'
import type { ModoSolicitud } from './modos'
import type { NuevaSolicitud } from './esquemas'
import type { ItemSolicitud, MetodoPago } from './tipos'

/**
 * Limpieza fija: la misma limpieza todos los días, cada semana o cada 15 días, mismo turno.
 * Cada visita genera su propia solicitud unos días antes (`diasAnticipacion`), y desde ahí sigue
 * el flujo de siempre (cotizar, pagar, asignar). El cliente ve la próxima fecha, la pausa,
 * la reanuda o cancela la serie. El descuento por recurrencia es decisión de Edgar.
 * «Todos los días» usa el turno (mañana 8:00–12:00 o tarde 12:00–17:00), no una hora libre.
 */
export const FRECUENCIAS = ['diaria', 'semanal', 'quincenal'] as const
export type Frecuencia = (typeof FRECUENCIAS)[number]

export const DIAS_FRECUENCIA: Record<Frecuencia, number> = { diaria: 1, semanal: 7, quincenal: 14 }

export const ETIQUETA_FRECUENCIA: Record<Frecuencia, string> = {
  diaria: 'Todos los días',
  semanal: 'Cada semana',
  quincenal: 'Cada 15 días',
}

export type EstadoRecurrencia = 'activa' | 'pausada' | 'cancelada'

export interface Recurrencia {
  id: string
  clienteId: string
  hogarId: string
  items: ItemSolicitud[]
  metodoPago: MetodoPago
  turno: TurnoId
  frecuencia: Frecuencia
  /** Próxima visita que todavía no tiene solicitud. */
  proximaFecha: string
  estado: EstadoRecurrencia
  modo: ModoSolicitud
  personaPreferidaId: string | null
  notas: string
  creadaEn: string
  actualizadaEn: string
  /** Solicitudes de cada visita, en orden. */
  solicitudes: string[]
}

const itemSchema = z.object({
  servicioId: z.string().min(1).max(64),
  cantidad: z.number().int().min(1).max(9),
})

/** Lo que manda el cliente al pedir que su limpieza se repita (junto con la primera visita). */
export const nuevaRecurrenciaSchema = z.object({
  hogarId: z.string().min(1).max(64),
  items: z.array(itemSchema).min(1).max(7),
  turno: z.enum(TURNO_IDS),
  metodoPago: z.enum(['transferencia', 'tarjeta', 'efectivo']),
  frecuencia: z.enum(FRECUENCIAS),
  /** Fecha de la primera visita (la solicitud que se acaba de crear). */
  primeraFecha: z.string().regex(FECHA_RE, 'Fecha inválida'),
  primeraSolicitudId: z.string().min(1).max(64).nullish(),
  modo: z.enum(['rapido', 'ofertas']).optional(),
  personaPreferidaId: z.string().min(1).max(64).nullish(),
  notas: z.string().trim().max(300).optional(),
})
export type NuevaRecurrenciaInput = z.input<typeof nuevaRecurrenciaSchema>
export type NuevaRecurrencia = z.output<typeof nuevaRecurrenciaSchema>

export type ResultadoRecurrencia<T> =
  | { ok: true; valor: T }
  | { ok: false; error: { codigo: 'ESTADO_INVALIDO' | 'DATOS_INVALIDOS'; mensaje: string } }

export function crearRecurrencia(
  datos: NuevaRecurrencia,
  ctx: { id: string; ahora: string; clienteId: string; config: FixoConfig },
): ResultadoRecurrencia<Recurrencia> {
  if (!ctx.config.recurrencia.frecuencias.includes(datos.frecuencia)) {
    return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Esa frecuencia no está disponible.' } }
  }
  return {
    ok: true,
    valor: {
      id: ctx.id,
      clienteId: ctx.clienteId,
      hogarId: datos.hogarId,
      items: datos.items,
      metodoPago: datos.metodoPago,
      turno: datos.turno,
      frecuencia: datos.frecuencia,
      proximaFecha: sumarDias(datos.primeraFecha, DIAS_FRECUENCIA[datos.frecuencia]),
      estado: 'activa',
      modo: datos.modo ?? ctx.config.modos.predeterminado,
      personaPreferidaId: datos.personaPreferidaId ?? null,
      notas: datos.notas ?? '',
      creadaEn: ctx.ahora,
      actualizadaEn: ctx.ahora,
      solicitudes: datos.primeraSolicitudId ? [datos.primeraSolicitudId] : [],
    },
  }
}

/**
 * Visitas a las que ya les toca su solicitud, y la próxima fecha que queda pendiente.
 * Una visita se crea `diasAnticipacion` días antes. Si se pasó la fecha sin crearla (nadie abrió
 * Fixer en semanas), se salta: nunca se pide una limpieza para hoy o para antes.
 */
export function visitasPorCrear(
  r: Recurrencia,
  hoy: string,
  config: FixoConfig,
): { fechas: string[]; proximaFecha: string } {
  if (r.estado !== 'activa') return { fechas: [], proximaFecha: r.proximaFecha }
  const paso = DIAS_FRECUENCIA[r.frecuencia]
  const minima = sumarDias(hoy, 1)
  const fechas: string[] = []
  let f = r.proximaFecha
  while (sumarDias(f, -config.recurrencia.diasAnticipacion) <= hoy) {
    if (f >= minima) fechas.push(f)
    f = sumarDias(f, paso)
  }
  return { fechas, proximaFecha: f }
}

/** Datos de la solicitud de una visita (el repositorio le pone la clave de idempotencia). */
export function solicitudDeVisita(
  r: Recurrencia,
  fecha: string,
): Omit<NuevaSolicitud, 'idempotencyKey' | 'aceptaPrivacidad'> {
  return {
    hogarId: r.hogarId,
    items: r.items.map((i) => ({ ...i })),
    fecha,
    turno: r.turno,
    metodoPago: r.metodoPago,
    modo: r.modo,
    personaPreferidaId: r.modo === 'rapido' ? r.personaPreferidaId : null,
    ...(r.notas ? { notas: r.notas } : {}),
  }
}

export type CambioRecurrencia = 'pausar' | 'reanudar' | 'cancelar'

export function cambiarRecurrencia(
  r: Recurrencia,
  cambio: CambioRecurrencia,
  ctx: { ahora: string; hoy: string },
): ResultadoRecurrencia<Recurrencia> {
  const invalido = (mensaje: string): ResultadoRecurrencia<Recurrencia> => ({
    ok: false,
    error: { codigo: 'ESTADO_INVALIDO', mensaje },
  })
  if (r.estado === 'cancelada') return invalido('Esta limpieza fija ya está cancelada.')
  const n: Recurrencia = { ...r, actualizadaEn: ctx.ahora }
  switch (cambio) {
    case 'pausar':
      if (r.estado !== 'activa') return invalido('Ya está en pausa.')
      n.estado = 'pausada'
      break
    case 'reanudar': {
      if (r.estado !== 'pausada') return invalido('Ya está activa.')
      n.estado = 'activa'
      // Sigue el mismo día de la semana, desde mañana en adelante.
      const paso = DIAS_FRECUENCIA[r.frecuencia]
      let f = r.proximaFecha
      while (f <= ctx.hoy) f = sumarDias(f, paso)
      n.proximaFecha = f
      break
    }
    case 'cancelar':
      n.estado = 'cancelada'
      break
  }
  return { ok: true, valor: n }
}

/** Descuento (centavos) que se sugiere al cotizar una visita de limpieza fija. */
export function descuentoRecurrencia(montoCentavos: number, config: FixoConfig): number {
  return Math.round((montoCentavos * config.recurrencia.descuentoPorcentaje) / 100)
}

const DIAS = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'] as const

/** '2026-12-07' → "los lunes". */
export function diaDeLaSerie(fecha: string): string {
  return `los ${DIAS[new Date(`${fecha}T00:00:00Z`).getUTCDay()]}`
}
