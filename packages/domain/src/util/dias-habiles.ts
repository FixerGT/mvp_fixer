import { diaDeLaSemana } from '../personal/disponibilidad'
import { sumarDias } from './tiempo'

/**
 * Días y horas hábiles de Guatemala. Los usan el retracto (5 días hábiles), los plazos de quejas
 * (acuse en 1 día hábil, resolución en 5) y los de la garantía (4 horas hábiles).
 *
 *  - Día hábil: lunes a viernes que no sea feriado.
 *  - Hora hábil: dentro del horario de atención, que es de lunes a sábado (menos feriados).
 *    PENDIENTE de Edgar: el horario de atención (por defecto 8:00 a 17:00).
 */

/** Horario de atención del equipo, en hora de Guatemala. PENDIENTE de Edgar. */
export const HORARIO_ATENCION = { dias: [1, 2, 3, 4, 5, 6], desde: '08:00', hasta: '17:00' } as const

const FERIADOS_FIJOS = ['01-01', '05-01', '06-30', '09-15', '10-20', '11-01', '12-25'] as const

const DESFASE_GT_MS = 6 * 3_600_000

/** Domingo de Pascua (algoritmo anónimo gregoriano de Meeus/Jones/Butcher), como 'AAAA-MM-DD'. */
export function domingoDePascua(anio: number): string {
  const a = anio % 19
  const b = Math.floor(anio / 100)
  const c = anio % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

/** Feriados de un año: los fijos más Jueves y Viernes Santo. */
export function feriadosDe(anio: number): readonly string[] {
  const pascua = domingoDePascua(anio)
  return [...FERIADOS_FIJOS.map((f) => `${anio}-${f}`), sumarDias(pascua, -3), sumarDias(pascua, -2)].sort()
}

export function esFeriado(fecha: string): boolean {
  return feriadosDe(Number(fecha.slice(0, 4))).includes(fecha)
}

/** Lunes a viernes y no feriado. */
export function esDiaHabil(fecha: string): boolean {
  const d = diaDeLaSemana(fecha)
  return d >= 1 && d <= 5 && !esFeriado(fecha)
}

/** Suma `n` días hábiles (n ≥ 0) a una fecha. El día de partida no cuenta. */
export function sumarDiasHabiles(fecha: string, n: number): string {
  let actual = fecha
  let faltan = Math.max(0, Math.floor(n))
  while (faltan > 0) {
    actual = sumarDias(actual, 1)
    if (esDiaHabil(actual)) faltan -= 1
  }
  return actual
}

/** Días hábiles completos que pasaron después de `desde` hasta `hasta` (ambos 'AAAA-MM-DD'). */
export function diasHabilesTranscurridos(desde: string, hasta: string): number {
  let n = 0
  for (let f = sumarDias(desde, 1); f <= hasta; f = sumarDias(f, 1)) if (esDiaHabil(f)) n += 1
  return n
}

/** ¿Se atiende ese día? Lunes a sábado, sin feriados. */
export function seAtiende(fecha: string): boolean {
  return (HORARIO_ATENCION.dias as readonly number[]).includes(diaDeLaSemana(fecha)) && !esFeriado(fecha)
}

const aMinutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

const FIN_MIN = aMinutos(HORARIO_ATENCION.hasta)
const INICIO_MIN = aMinutos(HORARIO_ATENCION.desde)

function partesGt(ms: number): { fecha: string; minuto: number } {
  const local = ms - DESFASE_GT_MS
  return {
    fecha: new Date(local).toISOString().slice(0, 10),
    minuto: Math.floor((local % 86_400_000) / 60_000),
  }
}

const aMs = (fecha: string, minuto: number) => Date.parse(`${fecha}T00:00:00.000Z`) + minuto * 60_000 + DESFASE_GT_MS

/** Primer instante en horario de atención a partir de `ms` (puede ser el mismo). */
function alHorario(ms: number): { fecha: string; minuto: number } {
  let { fecha, minuto } = partesGt(ms)
  if (seAtiende(fecha) && minuto >= INICIO_MIN && minuto < FIN_MIN) return { fecha, minuto }
  if (seAtiende(fecha) && minuto < INICIO_MIN) return { fecha, minuto: INICIO_MIN }
  fecha = sumarDias(fecha, 1)
  while (!seAtiende(fecha)) fecha = sumarDias(fecha, 1)
  return { fecha, minuto: INICIO_MIN }
}

/**
 * Suma horas de atención (no de reloj): solo corre el tiempo dentro del horario de atención.
 * Si el momento de partida cae fuera, empieza a contar en la siguiente apertura.
 * Ej.: viernes 16:00 + 4 h hábiles = sábado 11:00.
 */
export function sumarHorasHabiles(iso: string, horas: number): string {
  let restante = Math.max(0, Math.round(horas * 60))
  let { fecha, minuto } = alHorario(Date.parse(iso))
  while (restante > 0) {
    const disponible = FIN_MIN - minuto
    if (restante <= disponible) {
      minuto += restante
      restante = 0
    } else {
      restante -= disponible
      ;({ fecha, minuto } = alHorario(aMs(sumarDias(fecha, 1), 0)))
    }
  }
  return new Date(aMs(fecha, minuto)).toISOString()
}
