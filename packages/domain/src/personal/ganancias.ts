import type { TurnoId } from '../catalogo/turnos'
import type { FixoConfig } from '../config/fixo.config'
import { modoDe } from '../solicitud/modos'
import type { ItemSolicitud, Solicitud } from '../solicitud/tipos'
import type { Centavos } from '../util/dinero'
import { sumarDias } from '../util/tiempo'
import { diaDeLaSemana } from './disponibilidad'

/**
 * Ganancias de una persona del personal: lo que recibe por cada servicio después de la comisión
 * de Fixer, más sus propinas y su parte de los cargos por cancelar tarde.
 *
 * PENDIENTE de Edgar (preguntas §2 y §7): la comisión y el reparto. Se leen de `FIXO_CONFIG`
 * (`personal.comisionRapidoPorcentaje`, `modos.ofertas.comisionPorcentaje` y las políticas de
 * propina y cancelación); cambiarlos no toca esta lógica.
 *
 * Cuenta por la fecha del servicio (hora de Guatemala). Un servicio cuenta como ganado cuando
 * queda cerrado (el cliente confirmó o pasaron las horas sin reclamo). Mientras tanto aparece
 * «por confirmar» o «con reclamo» y no suma al total.
 */

export type EstadoGanancia = 'ganado' | 'por_confirmar' | 'con_reclamo'
export type TipoGanancia = 'servicio' | 'cancelacion'

export interface GananciaServicio {
  solicitudId: string
  codigo: string
  fecha: string
  turno: TurnoId
  items: ItemSolicitud[]
  tipo: TipoGanancia
  estado: EstadoGanancia
  /** Precio acordado con el cliente, o el cargo si canceló tarde. */
  precioCentavos: Centavos
  /** Lo que se queda Fixer, en %. */
  comisionPorcentaje: number
  /** Lo que recibe la persona por el servicio o el cargo (sin propina). */
  netoCentavos: Centavos
  propinaCentavos: Centavos
  /** Neto + propina. */
  totalCentavos: Centavos
}

export interface Periodo {
  /** `AAAA-MM-DD`, los dos incluidos. */
  desde: string
  hasta: string
}

export interface ResumenGanancias extends Periodo {
  /** Servicios completados (cerrados) en el periodo. Los cargos por cancelar no cuentan aquí. */
  servicios: number
  netoCentavos: Centavos
  propinasCentavos: Centavos
  totalCentavos: Centavos
  /** Servicios terminados que todavía no cuentan (por confirmar o con reclamo). */
  porConfirmar: number
  porConfirmarCentavos: Centavos
}

export interface Ganancias {
  hoy: string
  semana: ResumenGanancias
  mes: ResumenGanancias
  /** Los del mes, del más reciente al más viejo. */
  servicios: GananciaServicio[]
  comision: { rapidoPorcentaje: number; ofertasPorcentaje: number }
}

const acotar = (pct: number) => Math.min(100, Math.max(0, pct))

/** Semana que contiene `hoy`, empezando el día configurado (1 = lunes). */
export function periodoSemana(hoy: string, inicioSemana: 0 | 1 = 1): Periodo {
  const atras = (diaDeLaSemana(hoy) - inicioSemana + 7) % 7
  const desde = sumarDias(hoy, -atras)
  return { desde, hasta: sumarDias(desde, 6) }
}

/** Mes calendario que contiene `hoy`. */
export function periodoMes(hoy: string): Periodo {
  const desde = `${hoy.slice(0, 7)}-01`
  const [a, m] = [Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7))]
  const siguiente = m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`
  return { desde, hasta: sumarDias(siguiente, -1) }
}

/** Comisión de Fixer (%) según cómo se eligió a la persona. */
export function comisionDe(s: Pick<Solicitud, 'modo'>, config: FixoConfig): number {
  return acotar(
    modoDe(s) === 'ofertas' ? config.modos.ofertas.comisionPorcentaje : config.personal.comisionRapidoPorcentaje,
  )
}

/** Lo que recibe la persona de un precio, después de la comisión del modo (sin propina). */
export function netoDe(montoCentavos: Centavos, s: Pick<Solicitud, 'modo'>, config: FixoConfig): Centavos {
  return Math.round((montoCentavos * (100 - comisionDe(s, config))) / 100)
}

/** Precio que aceptó el cliente (la cotización vigente aceptada o la última aceptada). */
function precioAcordado(s: Solicitud): Centavos | null {
  const c =
    s.cotizaciones.find((x) => x.vigente && x.aceptadaEn) ?? [...s.cotizaciones].reverse().find((x) => x.aceptadaEn)
  return c ? c.montoCentavos : null
}

function estadoDe(s: Solicitud): EstadoGanancia | null {
  if (s.estado === 'cerrada') return 'ganado'
  if (s.estado === 'finalizada') return 'por_confirmar'
  if (s.estado === 'en_disputa') return 'con_reclamo'
  return null
}

/** Lo que gana la persona con una solicitud, o null si (todavía) no gana nada con ella. */
export function gananciaDe(s: Solicitud, proveedorId: string, config: FixoConfig): GananciaServicio | null {
  if (s.proveedorId !== proveedorId) return null
  const base = { solicitudId: s.id, codigo: s.codigo, fecha: s.fecha, turno: s.turno, items: s.items.map((i) => ({ ...i })) }

  if (s.estado === 'cancelada') {
    const cargo = s.cancelacion?.cargo
    if (!cargo || cargo.paraPersonalCentavos <= 0) return null
    return {
      ...base,
      tipo: 'cancelacion',
      estado: 'ganado',
      precioCentavos: cargo.cargoCentavos,
      comisionPorcentaje: cargo.cargoCentavos > 0 ? 100 - Math.round((cargo.paraPersonalCentavos * 100) / cargo.cargoCentavos) : 0,
      netoCentavos: cargo.paraPersonalCentavos,
      propinaCentavos: 0,
      totalCentavos: cargo.paraPersonalCentavos,
    }
  }

  const estado = estadoDe(s)
  const precio = precioAcordado(s)
  if (!estado || precio == null) return null
  const comision = comisionDe(s, config)
  const neto = netoDe(precio, s, config)
  const propina = s.propina && s.propina.proveedorId === proveedorId ? s.propina.paraPersonalCentavos : 0
  return {
    ...base,
    tipo: 'servicio',
    estado,
    precioCentavos: precio,
    comisionPorcentaje: comision,
    netoCentavos: neto,
    propinaCentavos: propina,
    totalCentavos: neto + propina,
  }
}

export function resumenGanancias(lineas: readonly GananciaServicio[], periodo: Periodo): ResumenGanancias {
  const r: ResumenGanancias = {
    ...periodo,
    servicios: 0,
    netoCentavos: 0,
    propinasCentavos: 0,
    totalCentavos: 0,
    porConfirmar: 0,
    porConfirmarCentavos: 0,
  }
  for (const l of lineas) {
    if (l.fecha < periodo.desde || l.fecha > periodo.hasta) continue
    if (l.estado !== 'ganado') {
      r.porConfirmar++
      r.porConfirmarCentavos += l.totalCentavos
      continue
    }
    if (l.tipo === 'servicio') r.servicios++
    r.netoCentavos += l.netoCentavos
    r.propinasCentavos += l.propinaCentavos
    r.totalCentavos += l.totalCentavos
  }
  return r
}

/**
 * Resumen de la semana y del mes de `hoy`, y la lista del mes por servicio.
 * Solo lee: no marca nada como pagado.
 */
export function gananciasDe(
  proveedorId: string,
  solicitudes: readonly Solicitud[],
  hoy: string,
  config: FixoConfig,
): Ganancias {
  const semana = periodoSemana(hoy, config.personal.inicioSemana)
  const mes = periodoMes(hoy)
  // La semana puede empezar en el mes anterior: se calculan las dos sobre todas las líneas.
  const desde = semana.desde < mes.desde ? semana.desde : mes.desde
  const lineas = solicitudes
    .filter((s) => s.proveedorId === proveedorId && s.fecha >= desde && s.fecha <= mes.hasta)
    .map((s) => gananciaDe(s, proveedorId, config))
    .filter((l): l is GananciaServicio => l != null)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.turno.localeCompare(a.turno) || b.codigo.localeCompare(a.codigo))
  return {
    hoy,
    semana: resumenGanancias(lineas, semana),
    mes: resumenGanancias(lineas, mes),
    servicios: lineas.filter((l) => l.fecha >= mes.desde),
    comision: {
      rapidoPorcentaje: acotar(config.personal.comisionRapidoPorcentaje),
      ofertasPorcentaje: acotar(config.modos.ofertas.comisionPorcentaje),
    },
  }
}
