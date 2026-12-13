import { TURNO_BASE_IDS, franjasQueOcupa, ordenDelTurno, type TurnoId } from '../catalogo/turnos'
import type { FixoConfig } from '../config/fixo.config'
import { diaDeLaSemana, trabajaEn, type Disponibilidad } from '../personal/disponibilidad'
import { disponibilidadDe } from '../solicitud/asignacion-sugerida'
import { puede } from '../solicitud/maquina'
import type { Proveedor, Solicitud } from '../solicitud/tipos'
import { sumarDias } from '../util/tiempo'

/**
 * Calendario de despacho del equipo: personas en filas y, por cada día, los turnos de la mañana y
 * de la tarde. Muestra lo asignado y, aparte, lo que falta por asignar. Asignar o reasignar desde
 * aquí usa la acción `asignar` del dominio (vía el repositorio): el calendario solo ordena.
 */
export type VistaCalendario = 'dia' | 'semana'

export interface CeldaCalendario {
  fecha: string
  turno: TurnoId
  /** Trabaja ese día y turno según su disponibilidad (no mira la zona). */
  trabaja: boolean
  servicios: Solicitud[]
}

export interface FilaCalendario {
  proveedor: Pick<Proveedor, 'id' | 'nombre' | 'municipios' | 'activo'>
  /** En orden: por fecha y, dentro del día, mañana y tarde. */
  celdas: CeldaCalendario[]
  /** Servicios en el rango (para ver la carga de un vistazo). */
  total: number
}

export interface PorAsignar {
  solicitud: Solicitud
  /** Se puede asignar ya (pago y casa verificados). Si no, el motivo de la regla. */
  listaParaAsignar: boolean
  motivo: string | null
}

export interface CalendarioDespacho {
  desde: string
  hasta: string
  fechas: string[]
  filas: FilaCalendario[]
  porAsignar: PorAsignar[]
}

export interface DatosCalendario {
  proveedores: readonly Proveedor[]
  solicitudes: readonly Solicitud[]
  disponibilidades?: Readonly<Record<string, Disponibilidad>>
  /** Casas verificadas por id. Sin el dato, se toma como no verificada. */
  hogaresVerificados?: Readonly<Record<string, boolean>>
}

/** Estados sin persona que todavía piden algo del equipo antes del servicio. */
const SIN_PERSONA: readonly Solicitud['estado'][] = ['solicitada', 'cotizada', 'confirmada']

/** Lunes de la semana de una fecha `AAAA-MM-DD`. */
export function lunesDeLaSemana(fecha: string): string {
  const dia = diaDeLaSemana(fecha)
  return sumarDias(fecha, dia === 0 ? -6 : 1 - dia)
}

/** Las fechas que muestra la vista: el día, o de lunes a domingo. */
export function fechasDeVista(fecha: string, vista: VistaCalendario): string[] {
  if (vista === 'dia') return [fecha]
  const lunes = lunesDeLaSemana(fecha)
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))
}

/** Rango válido: fechas `AAAA-MM-DD`, en orden y de hasta 31 días. */
export function rangoValido(desde: string, hasta: string, maxDias = 31): boolean {
  const re = /^\d{4}-\d{2}-\d{2}$/
  if (!re.test(desde) || !re.test(hasta) || desde > hasta) return false
  return sumarDias(desde, maxDias - 1) >= hasta
}

function fechasEntre(desde: string, hasta: string): string[] {
  const fechas: string[] = []
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) fechas.push(f)
  return fechas
}

const porFechaYTurno = (a: Solicitud, b: Solicitud) =>
  a.fecha.localeCompare(b.fecha) || ordenDelTurno(a.turno) - ordenDelTurno(b.turno) || a.codigo.localeCompare(b.codigo)

export function armarCalendario(
  rango: { desde: string; hasta: string },
  datos: DatosCalendario,
  config: FixoConfig,
): CalendarioDespacho {
  const fechas = fechasEntre(rango.desde, rango.hasta)
  const enRango = datos.solicitudes.filter(
    (s) => s.fecha >= rango.desde && s.fecha <= rango.hasta && s.estado !== 'cancelada',
  )
  const filas: FilaCalendario[] = datos.proveedores
    .filter((p) => p.activo || enRango.some((s) => s.proveedorId === p.id))
    .map((p) => {
      const disp = disponibilidadDe(p, datos)
      const suyos = enRango.filter((s) => s.proveedorId === p.id)
      return {
        proveedor: { id: p.id, nombre: p.nombre, municipios: p.municipios, activo: p.activo },
        total: suyos.length,
        celdas: fechas.flatMap((fecha) =>
          TURNO_BASE_IDS.map((turno) => ({
            fecha,
            turno,
            trabaja: p.activo && trabajaEn(disp, fecha, turno),
            servicios: suyos.filter((s) => s.fecha === fecha && franjasQueOcupa(s.turno).includes(turno)).sort(porFechaYTurno),
          })),
        ),
      }
    })
    .sort((a, b) => b.total - a.total || a.proveedor.nombre.localeCompare(b.proveedor.nombre))

  const porAsignar = enRango
    .filter((s) => !s.proveedorId && SIN_PERSONA.includes(s.estado))
    .sort(porFechaYTurno)
    .map((s) => {
      const r = puede(s, 'asignar', 'agente', config, {
        hogarVerificado: datos.hogaresVerificados?.[s.hogarId] === true,
      })
      return { solicitud: s, listaParaAsignar: r.ok, motivo: r.ok ? null : r.error.mensaje }
    })

  return { desde: rango.desde, hasta: rango.hasta, fechas, filas, porAsignar }
}
