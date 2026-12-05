import { cotizacionVigente, pagoVerificado } from '../solicitud/maquina'
import type { Solicitud } from '../solicitud/tipos'
import type { Centavos } from '../util/dinero'
import { hoyEnGuatemala, sumarDias } from '../util/tiempo'
import { lunesDeLaSemana } from './calendario'

/**
 * Reportes del equipo por día, semana o mes. Cálculo puro: la pantalla solo lo dibuja.
 *
 * Cómo se cuenta (propuesta, PENDIENTE de Edgar en «Operación del equipo»):
 *  - ingresos: lo cobrado al cliente (precio acordado con el pago verificado), por fecha del
 *    servicio y sin las canceladas. No es la ganancia de Fixer: eso depende del modelo de negocio;
 *  - servicios: los programados en el periodo (sin cancelados);
 *  - cancelaciones y reclamos: por la fecha en que se cancelaron o se abrieron (hora de Guatemala);
 *  - tiempo hasta asignar: desde que se pidió hasta la primera asignación, de las asignadas en el periodo;
 *  - calificación: las que se dieron en el periodo.
 */
export type Agrupacion = 'dia' | 'semana' | 'mes'

export const AGRUPACIONES: readonly Agrupacion[] = ['dia', 'semana', 'mes']

export const ETIQUETA_AGRUPACION: Record<Agrupacion, string> = {
  dia: 'Por día',
  semana: 'Por semana',
  mes: 'Por mes',
}

export interface FiltroReporte {
  desde: string
  hasta: string
  agrupacion: Agrupacion
}

export interface PeriodoReporte {
  /** Primer día del periodo (`AAAA-MM-DD`). */
  inicio: string
  /** "lun 30 nov", "Semana del 30 nov" o "nov 2026". */
  etiqueta: string
  ingresosCentavos: Centavos
  servicios: number
  cancelaciones: number
  reclamos: number
}

export interface ReporteOperacion {
  filtro: FiltroReporte
  periodos: PeriodoReporte[]
  totales: {
    ingresosCentavos: Centavos
    servicios: number
    cancelaciones: number
    reclamos: number
    /** Promedio con un decimal, o null si no hubo calificaciones. */
    calificacionPromedio: number | null
    calificaciones: number
    /** Minutos promedio desde que se pidió hasta que se asignó, o null si no hubo asignaciones. */
    minutosHastaAsignar: number | null
    asignadas: number
  }
}

/** Lo que pagó el cliente por este servicio: el precio acordado con el pago verificado. 0 si se canceló. */
export function montoCobrado(s: Solicitud): Centavos {
  if (s.estado === 'cancelada' || !pagoVerificado(s)) return 0
  return cotizacionVigente(s)?.montoCentavos ?? 0
}

/** Primer día del periodo al que pertenece una fecha. */
export function inicioDePeriodo(fecha: string, agrupacion: Agrupacion): string {
  if (agrupacion === 'dia') return fecha
  if (agrupacion === 'semana') return lunesDeLaSemana(fecha)
  return `${fecha.slice(0, 7)}-01`
}

function siguientePeriodo(inicio: string, agrupacion: Agrupacion): string {
  if (agrupacion === 'dia') return sumarDias(inicio, 1)
  if (agrupacion === 'semana') return sumarDias(inicio, 7)
  const [a, m] = inicio.split('-').map(Number) as [number, number]
  return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`
}

const fmtDia = new Intl.DateTimeFormat('es-GT', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
const fmtDiaMes = new Intl.DateTimeFormat('es-GT', { timeZone: 'UTC', day: 'numeric', month: 'short' })
const fmtMes = new Intl.DateTimeFormat('es-GT', { timeZone: 'UTC', month: 'short', year: 'numeric' })
const sinPuntos = (t: string) => t.replace(/\./g, '').replace(/\s+de\s+/g, ' ')

export function etiquetaPeriodo(inicio: string, agrupacion: Agrupacion): string {
  const d = new Date(`${inicio}T00:00:00Z`)
  if (agrupacion === 'dia') return sinPuntos(fmtDia.format(d)).replace(',', '')
  if (agrupacion === 'semana') return `Semana del ${sinPuntos(fmtDiaMes.format(d))}`
  return sinPuntos(fmtMes.format(d))
}

/** Rango que se muestra por defecto: 14 días, 8 semanas o 6 meses hasta hoy (incluye lo programado). */
export function rangoPorDefecto(agrupacion: Agrupacion, hoy: string): FiltroReporte {
  if (agrupacion === 'dia') return { desde: sumarDias(hoy, -13), hasta: hoy, agrupacion }
  if (agrupacion === 'semana') {
    const lunes = lunesDeLaSemana(hoy)
    return { desde: sumarDias(lunes, -7 * 7), hasta: sumarDias(lunes, 6), agrupacion }
  }
  let inicio = inicioDePeriodo(hoy, 'mes')
  for (let i = 0; i < 5; i++) {
    const [a, m] = inicio.split('-').map(Number) as [number, number]
    inicio = m === 1 ? `${a - 1}-12-01` : `${a}-${String(m - 1).padStart(2, '0')}-01`
  }
  const finMes = sumarDias(siguientePeriodo(inicioDePeriodo(hoy, 'mes'), 'mes'), -1)
  return { desde: inicio, hasta: finMes, agrupacion }
}

/** Filtro válido: fechas en orden y a lo más 400 días. */
export function filtroReporteValido(f: FiltroReporte): boolean {
  const re = /^\d{4}-\d{2}-\d{2}$/
  return (
    re.test(f.desde) &&
    re.test(f.hasta) &&
    f.desde <= f.hasta &&
    sumarDias(f.desde, 400) >= f.hasta &&
    (AGRUPACIONES as readonly string[]).includes(f.agrupacion)
  )
}

const diaGt = (iso: string) => hoyEnGuatemala(new Date(iso))

/** Minutos desde que se pidió hasta la primera asignación, o null si nunca se asignó. */
export function minutosHastaAsignar(s: Solicitud): number | null {
  const paso = s.historial.find((h) => h.estado === 'asignada')
  if (!paso) return null
  return Math.max(0, Math.round((Date.parse(paso.en) - Date.parse(s.creadaEn)) / 60_000))
}

export function calcularReporte(solicitudes: readonly Solicitud[], filtro: FiltroReporte): ReporteOperacion {
  const { desde, hasta, agrupacion } = filtro
  const periodos = new Map<string, PeriodoReporte>()
  for (let p = inicioDePeriodo(desde, agrupacion); p <= hasta; p = siguientePeriodo(p, agrupacion)) {
    periodos.set(p, {
      inicio: p,
      etiqueta: etiquetaPeriodo(p, agrupacion),
      ingresosCentavos: 0,
      servicios: 0,
      cancelaciones: 0,
      reclamos: 0,
    })
  }
  const dentro = (fecha: string) => fecha >= desde && fecha <= hasta
  const periodo = (fecha: string) => periodos.get(inicioDePeriodo(fecha, agrupacion))!

  let estrellas = 0
  let calificaciones = 0
  let minutos = 0
  let asignadas = 0
  for (const s of solicitudes) {
    if (dentro(s.fecha) && s.estado !== 'cancelada') {
      const p = periodo(s.fecha)
      p.servicios++
      p.ingresosCentavos += montoCobrado(s)
    }
    if (s.estado === 'cancelada' && s.cancelacion && dentro(diaGt(s.cancelacion.en))) {
      periodo(diaGt(s.cancelacion.en)).cancelaciones++
    }
    if (s.disputa && dentro(diaGt(s.disputa.en))) periodo(diaGt(s.disputa.en)).reclamos++
    if (s.evaluacion && dentro(diaGt(s.evaluacion.creadaEn))) {
      estrellas += s.evaluacion.estrellas
      calificaciones++
    }
    const asignacion = s.historial.find((h) => h.estado === 'asignada')
    const m = minutosHastaAsignar(s)
    if (asignacion && m != null && dentro(diaGt(asignacion.en))) {
      minutos += m
      asignadas++
    }
  }
  const lista = [...periodos.values()]
  const suma = (k: 'ingresosCentavos' | 'servicios' | 'cancelaciones' | 'reclamos') =>
    lista.reduce((t, p) => t + p[k], 0)
  return {
    filtro,
    periodos: lista,
    totales: {
      ingresosCentavos: suma('ingresosCentavos'),
      servicios: suma('servicios'),
      cancelaciones: suma('cancelaciones'),
      reclamos: suma('reclamos'),
      calificacionPromedio: calificaciones ? Math.round((estrellas / calificaciones) * 10) / 10 : null,
      calificaciones,
      minutosHastaAsignar: asignadas ? Math.round(minutos / asignadas) : null,
      asignadas,
    },
  }
}

/** 45 → "45 min", 200 → "3 h 20 min", 3000 → "2 días 2 h". */
export function formatoDuracion(minutos: number): string {
  if (minutos < 60) return `${minutos} min`
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  if (h < 24) return m ? `${h} h ${m} min` : `${h} h`
  const d = Math.floor(h / 24)
  const hr = h % 24
  return `${d === 1 ? '1 día' : `${d} días`}${hr ? ` ${hr} h` : ''}`
}
