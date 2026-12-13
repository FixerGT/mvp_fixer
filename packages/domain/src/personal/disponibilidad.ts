import { z } from 'zod'
import { MUNICIPIO_IDS, type MunicipioId } from '../catalogo/municipios'
import { TURNO_BASE_IDS, franjasQueOcupa, type TurnoBaseId, type TurnoId } from '../catalogo/turnos'

/**
 * Disponibilidad del personal: qué días y turnos trabaja, en qué municipios y si está en pausa.
 * La usan el personal (su día a día) y el equipo (asignación sugerida). Fechas en hora de Guatemala.
 */

/** 0 = domingo … 6 = sábado, igual que `Date#getUTCDay` sobre una fecha `AAAA-MM-DD`. */
export const DIAS_SEMANA = [0, 1, 2, 3, 4, 5, 6] as const
export type DiaSemana = (typeof DIAS_SEMANA)[number]

export const NOMBRE_DIA: Record<DiaSemana, string> = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
}

export interface Disponibilidad {
  proveedorId: string
  /** Turnos que trabaja cada día de la semana. Un día sin turnos es día libre. */
  semana: Record<DiaSemana, TurnoBaseId[]>
  /** Municipios donde acepta trabajos. */
  municipios: MunicipioId[]
  /** Días puntuales sin trabajar (`AAAA-MM-DD`), por ejemplo vacaciones o un trámite. */
  diasLibres: string[]
  /** En pausa no recibe ofrecimientos ni aparece en «Trabajos cerca». */
  enPausa: boolean
  actualizadaEn: string
}

export const disponibilidadInputSchema = z.object({
  semana: z.partialRecord(z.enum(['0', '1', '2', '3', '4', '5', '6']), z.array(z.enum(TURNO_BASE_IDS)).max(TURNO_BASE_IDS.length)),
  municipios: z.array(z.enum(MUNICIPIO_IDS)).min(1, 'Elige al menos un municipio.'),
  diasLibres: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(60),
  enPausa: z.boolean(),
})
export type DisponibilidadInput = z.infer<typeof disponibilidadInputSchema>

/** Día de la semana de una fecha `AAAA-MM-DD` (la fecha ya está en hora de Guatemala). */
export function diaDeLaSemana(fecha: string): DiaSemana {
  return new Date(`${fecha}T12:00:00Z`).getUTCDay() as DiaSemana
}

/**
 * Lo que se asume si la persona nunca llenó su disponibilidad: lunes a sábado, los dos turnos,
 * en los municipios de su ficha. PENDIENTE de Edgar: confirmar este supuesto.
 */
export function disponibilidadPorDefecto(proveedorId: string, municipios: MunicipioId[], ahora: string): Disponibilidad {
  const todos = [...TURNO_BASE_IDS]
  return {
    proveedorId,
    semana: { 0: [], 1: todos, 2: todos, 3: todos, 4: todos, 5: todos, 6: todos },
    municipios: [...municipios],
    diasLibres: [],
    enPausa: false,
    actualizadaEn: ahora,
  }
}

export function normalizarDisponibilidad(
  proveedorId: string,
  input: DisponibilidadInput,
  ahora: string,
): Disponibilidad {
  const semana = {} as Record<DiaSemana, TurnoBaseId[]>
  for (const dia of DIAS_SEMANA) {
    const turnos = input.semana[String(dia) as `${DiaSemana}`] ?? []
    semana[dia] = TURNO_BASE_IDS.filter((t) => turnos.includes(t))
  }
  return {
    proveedorId,
    semana,
    municipios: [...new Set(input.municipios)],
    diasLibres: [...new Set(input.diasLibres)].sort(),
    enPausa: input.enPausa,
    actualizadaEn: ahora,
  }
}

export function cubreMunicipio(d: Disponibilidad, municipioId: string): boolean {
  return (d.municipios as string[]).includes(municipioId)
}

/** ¿Puede trabajar ese día y turno (la jornada pide las dos franjas)? No mira la zona ni los choques con otros servicios. */
export function trabajaEn(d: Disponibilidad, fecha: string, turno: TurnoId): boolean {
  if (d.enPausa) return false
  if (d.diasLibres.includes(fecha)) return false
  const hoy = d.semana[diaDeLaSemana(fecha)]
  return franjasQueOcupa(turno).every((f) => hoy.includes(f))
}

/** Disponible para un servicio concreto: día, turno y municipio. */
export function disponibleParaServicio(
  d: Disponibilidad,
  servicio: { fecha: string; turno: TurnoId; municipioId: string },
): boolean {
  return trabajaEn(d, servicio.fecha, servicio.turno) && cubreMunicipio(d, servicio.municipioId)
}
