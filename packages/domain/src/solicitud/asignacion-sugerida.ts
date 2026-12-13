import { nombreMunicipio } from '../catalogo/municipios'
import { franjasQueOcupa, turno as datosTurno } from '../catalogo/turnos'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import {
  NOMBRE_DIA,
  cubreMunicipio,
  diaDeLaSemana,
  disponibilidadPorDefecto,
  type Disponibilidad,
} from '../personal/disponibilidad'
import { reputacionDe } from '../personal/reputacion'
import { buscarChoque } from '../reglas/choques'
import type { Candidata, DatosCandidatas } from './modos'
import type { Proveedor, Solicitud } from './tipos'

/**
 * Asignación sugerida: a quién mandar, de mejor a peor, con los motivos a la vista.
 * Es el mismo criterio con el que «Fixer elige» ofrece el servicio (`candidatasRapido`).
 *
 * Requisitos (si falta uno, la persona no es apta y no suma puntos):
 *  - está activa y atiende el municipio de la casa;
 *  - trabaja ese día y turno, y no está en pausa (`disponibilidad.ts`);
 *  - no tiene otro servicio en esa fecha y turno.
 * Puntos (pesos en `FIXO_CONFIG.asignacion.pesos`, PENDIENTES de Edgar):
 *  - favorita del cliente;
 *  - calificación promedio (quien no tiene, cuenta con `estrellasSinCalificar`);
 *  - menos puntos por cada servicio que ya tiene ese día.
 * Empate: más servicios hechos y luego el nombre.
 */
export type PesosAsignacion = FixoConfig['asignacion']['pesos']

export type EfectoMotivo = 'a_favor' | 'en_contra' | 'impide' | 'neutro'

export interface MotivoSugerencia {
  /** Listo para mostrar: "Trabaja en Mixco", "4.8 ★", "Ya tiene 2 servicios ese día". */
  texto: string
  efecto: EfectoMotivo
  /** Lo que suma o resta al puntaje (0 si es un requisito). */
  puntos: number
  /**
   * Solo en `impide`: qué requisito falta. `activa`, `zona` y `horario` (choque) también los
   * rechaza la acción `asignar`; `disponibilidad` (día, turno, pausa o zona que eligió la persona)
   * no: el equipo puede asignar igual si lo habló con ella.
   */
  requisito?: 'activa' | 'zona' | 'disponibilidad' | 'horario'
}

export interface Sugerencia extends Candidata {
  /** Suma de los puntos de los motivos, con un decimal. */
  puntaje: number
  /** Cumple todos los requisitos: se le puede asignar u ofrecer. */
  apta: boolean
  /** Servicios que ya tiene ese día (sin contar este). */
  cargaDelDia: number
  motivos: MotivoSugerencia[]
}

export interface DatosSugerencia extends DatosCandidatas {
  /** Disponibilidad por persona. Si falta, `disponibilidadPorDefecto` (lunes a sábado, sus municipios). */
  disponibilidades?: Readonly<Record<string, Disponibilidad>>
}

/** Personas a las que ya se les ofreció este servicio, la asignada y la que el cliente pidió cambiar. */
export function personasDescartadas(s: Solicitud): Set<string> {
  const fuera = new Set((s.ofrecimientos ?? []).filter((o) => o.resultado !== 'aceptado').map((o) => o.proveedorId))
  if (s.cambioPersona) fuera.add(s.cambioPersona.anteriorId)
  if (s.proveedorId) fuera.add(s.proveedorId)
  return fuera
}

export function disponibilidadDe(p: Proveedor, datos: Pick<DatosSugerencia, 'disponibilidades'>): Disponibilidad {
  return datos.disponibilidades?.[p.id] ?? disponibilidadPorDefecto(p.id, p.municipios, '')
}

const redondear = (n: number) => Math.round(n * 10) / 10

function plural(n: number, uno: string, varios: string) {
  return n === 1 ? `1 ${uno}` : `${n} ${varios}`
}

/** Por qué no trabaja ese día y turno, o null si sí trabaja. */
function motivoSinTurno(d: Disponibilidad, s: Solicitud): string | null {
  if (d.enPausa) return 'En pausa'
  if (d.diasLibres.includes(s.fecha)) return 'Pidió ese día libre'
  const dia = NOMBRE_DIA[diaDeLaSemana(s.fecha)].toLowerCase()
  const turnos = d.semana[diaDeLaSemana(s.fecha)]
  if (turnos.length === 0) return `No trabaja los ${dia === 'sábado' || dia === 'domingo' ? `${dia}s` : dia}`
  const falta = franjasQueOcupa(s.turno).find((f) => !turnos.includes(f))
  if (falta) return `No trabaja el ${dia} en la ${datosTurno(falta).nombre.toLowerCase()}`
  return null
}

function sugerencia(
  s: Solicitud,
  proveedor: Proveedor,
  datos: DatosSugerencia,
  pesos: PesosAsignacion,
): Sugerencia {
  const motivos: MotivoSugerencia[] = []
  const impide = (texto: string, requisito: NonNullable<MotivoSugerencia['requisito']>) =>
    motivos.push({ texto, efecto: 'impide', puntos: 0, requisito })
  const municipio = s.hogarSnapshot.municipioId
  const nombreMun = nombreMunicipio(municipio)
  const disp = disponibilidadDe(proveedor, datos)

  if (!proveedor.activo) impide('No está activa', 'activa')
  if (!proveedor.municipios.includes(municipio)) impide(`No atiende ${nombreMun}`, 'zona')
  else if (!cubreMunicipio(disp, municipio)) impide(`No atiende ${nombreMun}`, 'disponibilidad')
  else motivos.push({ texto: `Trabaja en ${nombreMun}`, efecto: 'a_favor', puntos: 0 })
  const sinTurno = motivoSinTurno(disp, s)
  if (sinTurno) impide(sinTurno, 'disponibilidad')
  const choque = buscarChoque(proveedor.id, s.fecha, s.turno, datos.solicitudes, s.id)
  if (choque) impide(`Ya tiene ${choque.codigo} en ese turno`, 'horario')

  const favorita = proveedor.id === (s.personaPreferidaId ?? null)
  if (favorita) motivos.push({ texto: 'Favorita del cliente', efecto: 'a_favor', puntos: pesos.favorita })

  const reputacion = reputacionDe(proveedor.id, datos.solicitudes, datos.reputaciones?.[proveedor.id])
  if (reputacion.promedio != null) {
    motivos.push({
      texto: `${reputacion.promedio.toFixed(1)} ★`,
      efecto: 'neutro',
      puntos: redondear(reputacion.promedio * pesos.porEstrella),
    })
  } else {
    motivos.push({
      texto: 'Nueva en Fixer',
      efecto: 'neutro',
      puntos: redondear(pesos.estrellasSinCalificar * pesos.porEstrella),
    })
  }

  const cargaDelDia = datos.solicitudes.filter(
    (x) => x.id !== s.id && x.proveedorId === proveedor.id && x.fecha === s.fecha && x.estado !== 'cancelada',
  ).length
  if (cargaDelDia > 0) {
    motivos.push({
      texto: `Ya tiene ${plural(cargaDelDia, 'servicio', 'servicios')} ese día`,
      efecto: 'en_contra',
      puntos: -cargaDelDia * pesos.porServicioDelDia,
    })
  } else {
    motivos.push({ texto: 'Sin otros servicios ese día', efecto: 'a_favor', puntos: 0 })
  }

  const apta = !motivos.some((m) => m.efecto === 'impide')
  return {
    proveedor,
    reputacion,
    favorita,
    cargaDelDia,
    apta,
    motivos,
    puntaje: redondear(motivos.reduce((t, m) => t + m.puntos, 0)),
  }
}

/** Compara dos sugerencias: primero las aptas, luego más puntos, más servicios hechos y el nombre. */
export function compararSugerencias(a: Sugerencia, b: Sugerencia): number {
  return (
    Number(b.apta) - Number(a.apta) ||
    b.puntaje - a.puntaje ||
    b.reputacion.serviciosHechos - a.reputacion.serviciosHechos ||
    a.proveedor.nombre.localeCompare(b.proveedor.nombre)
  )
}

/**
 * Todas las personas que podrían ir, de mejor a peor, con su puntaje y sus motivos. Quedan fuera
 * la persona ya asignada, quien rechazó o dejó vencer este servicio y quien el cliente pidió cambiar.
 * Las que no cumplen un requisito van al final, con el motivo (`impide`).
 */
export function sugerirPersonas(
  s: Solicitud,
  datos: DatosSugerencia,
  pesos: PesosAsignacion = FIXO_CONFIG.asignacion.pesos,
): Sugerencia[] {
  const fuera = personasDescartadas(s)
  return datos.proveedores
    .filter((p) => !fuera.has(p.id))
    .map((p) => sugerencia(s, p, datos, pesos))
    .sort(compararSugerencias)
}

/**
 * ¿Se puede elegir al asignar a mano? Si es apta, o si solo le falta la disponibilidad (el equipo
 * puede haberlo hablado con ella). Zona, choque e inactiva los rechaza `asignar` de todas formas.
 */
export function elegibleParaAsignar(x: Pick<Sugerencia, 'motivos'>): boolean {
  return x.motivos.every((m) => m.efecto !== 'impide' || m.requisito === 'disponibilidad')
}

/** La mejor persona apta, o null si nadie cumple los requisitos. */
export function personaSugerida(
  s: Solicitud,
  datos: DatosSugerencia,
  pesos: PesosAsignacion = FIXO_CONFIG.asignacion.pesos,
): Sugerencia | null {
  return sugerirPersonas(s, datos, pesos).find((x) => x.apta) ?? null
}

/** "Rosa Méndez: Trabaja en Mixco, 4.8 ★, Sin otros servicios ese día". Para lectores de pantalla. */
export function textoSugerencia(x: Sugerencia): string {
  return `${x.proveedor.nombre}: ${x.motivos.map((m) => m.texto).join(', ')}`
}
