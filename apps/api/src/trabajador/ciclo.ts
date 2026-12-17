import { hoyEnGuatemala, sumarDias, type Actor } from '@fixer/domain'
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { avisos, solicitudes, trabajos } from '../db/esquema'
import type { Dependencias } from '../servicios/base'
import { alDia } from '../servicios/solicitudes'
import * as bc from '../servicios/bc'
import { correrRetencion } from '../tareas/retencion'
import { procesarEntrantes } from '../servicios/whatsapp'
import { procesarCola, type EnviadorAvisos } from './cola'

/**
 * Tareas del trabajador. Cada una dice cuándo le toca; `correrCiclo` ejecuta las que toquen, anota
 * cómo le fue a cada una en `trabajos` y sigue con las demás aunque una falle. Las horas de las
 * tareas diarias y semanales son de Guatemala (UTC−6, sin horario de verano).
 */

const SISTEMA: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }
const MIN = 60_000

type Frecuencia =
  | { cada: number }
  | { diaria: { hora: number } }
  | { semanal: { dia: number; hora: number } } // dia: 0 domingo … 1 lunes

export interface Tarea {
  nombre: string
  frecuencia: Frecuencia
  correr: (deps: Dependencias, enviador: EnviadorAvisos) => Promise<unknown>
}

/** Hora de Guatemala (UTC−6) de un instante, con el día de la semana. */
function enGuatemala(iso: string) {
  const d = new Date(Date.parse(iso) - 6 * 3_600_000)
  return { fecha: d.toISOString().slice(0, 10), hora: d.getUTCHours(), dia: d.getUTCDay() }
}

/** Instante (ISO) del último momento programado que ya pasó, para comparar con la última corrida. */
export function ultimoMomentoProgramado(f: Frecuencia, ahora: string): string | null {
  if ('cada' in f) return null
  const g = enGuatemala(ahora)
  let fecha = g.fecha
  const pasoHoy = g.hora >= ('diaria' in f ? f.diaria.hora : f.semanal.hora)
  if ('diaria' in f) {
    if (!pasoHoy) fecha = sumarDias(fecha, -1)
    return new Date(`${fecha}T${String(f.diaria.hora).padStart(2, '0')}:00:00-06:00`).toISOString()
  }
  let atras = (g.dia - f.semanal.dia + 7) % 7
  if (atras === 0 && !pasoHoy) atras = 7
  fecha = sumarDias(fecha, -atras)
  return new Date(`${fecha}T${String(f.semanal.hora).padStart(2, '0')}:00:00-06:00`).toISOString()
}

/** ¿Le toca correr ahora? `ultima` es el instante de su última corrida (null si nunca corrió). */
export function leToca(f: Frecuencia, ultima: string | null, ahora: string): boolean {
  if ('cada' in f) return !ultima || Date.parse(ahora) - Date.parse(ultima) >= f.cada
  const programado = ultimoMomentoProgramado(f, ahora)!
  return !ultima || ultima < programado
}

/** Recordatorio 24 h antes: servicios confirmados o asignados de mañana que aún no avisaron. */
export async function recordatorios(deps: Dependencias): Promise<number> {
  const db = deps.conexion.db
  const manana = sumarDias(hoyEnGuatemala(new Date(deps.reloj())), 1)
  const filas = await db
    .select({ id: solicitudes.id, codigo: solicitudes.codigo, clienteId: solicitudes.clienteId })
    .from(solicitudes)
    .where(and(eq(solicitudes.fecha, manana), inArray(solicitudes.estado, ['asignada'])))
  let n = 0
  for (const s of filas) {
    const [ya] = await db
      .select({ id: avisos.id })
      .from(avisos)
      .where(and(eq(avisos.solicitudId, s.id), eq(avisos.tipo, 'recordatorio_servicio')))
      .limit(1)
    if (ya) continue
    await deps.notificador.enviar(
      db,
      [
        {
          tipo: 'recordatorio_servicio',
          destino: { tipo: 'cliente', id: s.clienteId },
          solicitudId: s.id,
          texto: `Mañana es tu servicio ${s.codigo}. Recuerda tener lista la entrada y a la persona que abre.`,
          enlace: `/mi-hogar/servicios/${s.id}`,
        },
      ],
      { ahora: deps.reloj(), generarId: deps.generarId },
    )
    n++
  }
  return n
}

export const TAREAS: Tarea[] = [
  // Mensajes de WhatsApp (entrada con frase y Sofía), en el orden en que llegaron.
  { nombre: 'whatsapp_entrantes', frecuencia: { cada: 1_000 }, correr: (d) => procesarEntrantes(d) },
  { nombre: 'avisos', frecuencia: { cada: 5_000 }, correr: (d, e) => procesarCola(d, e) },
  { nombre: 'al_dia', frecuencia: { cada: 60_000 }, correr: (d) => alDia(d) },
  { nombre: 'recordatorios', frecuencia: { cada: 15 * MIN }, correr: (d) => recordatorios(d) },
  { nombre: 'retencion', frecuencia: { diaria: { hora: 3 } }, correr: (d) => correrRetencion(d) },
  {
    nombre: 'liquidaciones',
    frecuencia: { semanal: { dia: 1, hora: 6 } },
    correr: async (d) => {
      const r = await bc.generarLiquidaciones(d, SISTEMA)
      return r.ok ? r.valor.length : r
    },
  },
]

export interface ResultadoCiclo {
  corridas: string[]
  errores: Array<{ tarea: string; mensaje: string }>
}

/** Una tarea diaria o semanal que falla se vuelve a intentar a los 5 minutos, no al día o la semana siguiente. */
const ESPERA_REINTENTO_MS = 5 * MIN
const reintentoDesde = new Map<string, number>()

export async function correrCiclo(deps: Dependencias, enviador: EnviadorAvisos, tareas: readonly Tarea[] = TAREAS): Promise<ResultadoCiclo> {
  const db = deps.conexion.db
  const ahora = deps.reloj()
  const salida: ResultadoCiclo = { corridas: [], errores: [] }
  for (const t of tareas) {
    const [fila] = await db.select().from(trabajos).where(eq(trabajos.nombre, t.nombre))
    if (!leToca(t.frecuencia, fila?.ultimaCorrida ?? null, ahora)) continue
    if ((reintentoDesde.get(t.nombre) ?? 0) > Date.parse(ahora)) continue
    // Se anota antes de correr: si dos procesos coinciden, solo uno gana la fila.
    const [tomada] = await db
      .insert(trabajos)
      .values({ nombre: t.nombre, ultimaCorrida: ahora })
      .onConflictDoUpdate({
        target: trabajos.nombre,
        set: { ultimaCorrida: ahora },
        setWhere: fila?.ultimaCorrida ? eq(trabajos.ultimaCorrida, fila.ultimaCorrida) : isNull(trabajos.ultimaCorrida),
      })
      .returning({ n: trabajos.nombre })
    if (!tomada) continue
    try {
      await t.correr(deps, enviador)
      await db.update(trabajos).set({ ultimoResultado: 'ok', ultimoError: null }).where(eq(trabajos.nombre, t.nombre))
      reintentoDesde.delete(t.nombre)
      salida.corridas.push(t.nombre)
    } catch (e) {
      const mensaje = e instanceof Error ? e.message.slice(0, 300) : 'error'
      const periodica = !('cada' in t.frecuencia)
      await db
        .update(trabajos)
        .set({
          ultimoResultado: 'error',
          ultimoError: mensaje,
          // Diaria o semanal: queda como si no hubiera corrido, para reintentarla pronto.
          ...(periodica ? { ultimaCorrida: fila?.ultimaCorrida ?? null } : {}),
        })
        .where(eq(trabajos.nombre, t.nombre))
      if (periodica) reintentoDesde.set(t.nombre, Date.parse(ahora) + ESPERA_REINTENTO_MS)
      salida.errores.push({ tarea: t.nombre, mensaje })
    }
  }
  return salida
}

