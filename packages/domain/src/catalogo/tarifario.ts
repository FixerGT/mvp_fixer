import { diaDeLaSemana } from '../personal/disponibilidad'
import { inicioTurnoIso } from '../util/tiempo'
import type { Centavos } from '../util/dinero'
import type { TurnoId } from './turnos'

/**
 * Tarifario vigente de FIXER, tomado de fixer.gt (revisado el 2026-12-08).
 * Precios por servicio, con IVA incluido (12 %) y factura electrónica, en centavos.
 * Si FIXO cambia un monto, se cambia aquí y en ningún otro lugar.
 */

export type TarifaDia = 'semana' | 'domingo'

export interface Paquete {
  id: 'cocina-banos' | 'express' | 'esencial'
  nombre: string
  /** Precio por servicio: lunes a sábado y domingo. */
  precio: Record<TarifaDia, Centavos>
  /** Duración en sitio. `esencial` también puede hacerse con 2 personas en la mitad de horas. */
  horas: number
  personas: 1
  /** Hasta cuántos cuartos incluye. 0 = el paquete no limpia cuartos. */
  cuartosIncluidos: number
  banosIncluidos: number
  cocinas: number
}

export const PAQUETES: readonly Paquete[] = [
  {
    id: 'cocina-banos',
    nombre: 'Cocina y baños limpios',
    precio: { semana: 12_900, domingo: 18_900 },
    horas: 2,
    personas: 1,
    cuartosIncluidos: 0,
    banosIncluidos: 1,
    cocinas: 1,
  },
  {
    id: 'express',
    nombre: 'Express',
    precio: { semana: 29_900, domingo: 43_900 },
    horas: 4,
    personas: 1,
    cuartosIncluidos: 3,
    banosIncluidos: 2,
    cocinas: 1,
  },
  {
    id: 'esencial',
    nombre: 'Esencial',
    precio: { semana: 54_900, domingo: 78_900 },
    horas: 8,
    personas: 1,
    cuartosIncluidos: 5,
    banosIncluidos: 2,
    cocinas: 1,
  },
]

export type PaqueteId = Paquete['id']

export interface Adicional {
  id: 'cuarto' | 'bano' | 'patio' | 'mascotas'
  nombre: string
  precio: Record<TarifaDia, Centavos>
}

export const ADICIONALES: readonly Adicional[] = [
  { id: 'cuarto', nombre: 'Cuarto adicional', precio: { semana: 5_900, domingo: 7_900 } },
  { id: 'bano', nombre: 'Baño adicional', precio: { semana: 5_900, domingo: 7_900 } },
  { id: 'patio', nombre: 'Patio hasta 20 m² (1 hora)', precio: { semana: 6_900, domingo: 9_900 } },
  { id: 'mascotas', nombre: 'Área de mascotas (1 hora)', precio: { semana: 7_900, domingo: 10_900 } },
]

/** Zonas de la ciudad de Guatemala donde se atiende hoy. Otras zonas entran a lista de espera. */
export const ZONAS_CUBIERTAS: readonly number[] = [1, 4, 5, 10, 16]
export const MUNICIPIO_CUBIERTO = 'guatemala'

/** El domingo se reserva con al menos 48 horas de anticipación. */
export const HORAS_ANTICIPACION_DOMINGO = 48

/** Porcentaje de IVA que ya viene dentro de los precios. */
export const IVA_PORCENTAJE = 12

export function paquete(id: PaqueteId): Paquete {
  const p = PAQUETES.find((x) => x.id === id)
  if (!p) throw new Error(`Paquete desconocido: ${id}`)
  return p
}

export function zonaCubierta(municipioId: string, zona: number | null): boolean {
  return municipioId === MUNICIPIO_CUBIERTO && zona != null && ZONAS_CUBIERTAS.includes(zona)
}

/** Parte del precio que es IVA (el precio ya lo incluye). */
export function ivaIncluido(total: Centavos): Centavos {
  return total - Math.round((total * 100) / (100 + IVA_PORCENTAJE))
}

export function tarifaDelDia(fecha: string): TarifaDia {
  return diaDeLaSemana(fecha) === 0 ? 'domingo' : 'semana'
}

/** Precio de un adicional suelto en la tarifa del día. */
export function precioAdicional(id: Adicional['id'], tarifa: TarifaDia): Centavos {
  return ADICIONALES.find((a) => a.id === id)!.precio[tarifa]
}

/**
 * Líneas de precio de un paquete: el base, más los cuartos y baños que pasen de lo incluido
 * (se suman solos según la vivienda), más patio y mascotas si se piden.
 */
export function lineasDePaquete(
  id: PaqueteId,
  tarifa: TarifaDia,
  extras: { cuartos: number; banos: number; patio: boolean; mascotas: boolean },
): LineaCotizacion[] {
  const p = paquete(id)
  const lineas: LineaCotizacion[] = [{ concepto: p.nombre, cantidad: 1, montoCentavos: p.precio[tarifa] }]
  const sumar = (adicional: Adicional['id'], cantidad: number) => {
    if (cantidad <= 0) return
    const a = ADICIONALES.find((x) => x.id === adicional)!
    lineas.push({ concepto: a.nombre, cantidad, montoCentavos: a.precio[tarifa] * cantidad })
  }
  sumar('cuarto', Math.max(0, extras.cuartos - p.cuartosIncluidos))
  sumar('bano', Math.max(0, extras.banos - p.banosIncluidos))
  sumar('patio', extras.patio ? 1 : 0)
  sumar('mascotas', extras.mascotas ? 1 : 0)
  return lineas
}

export interface EntradaCotizacion {
  paquete: PaqueteId
  cuartos: number
  banos: number
  patio: boolean
  mascotas: boolean
  /** Casa de dos niveles o más: se cotiza a mano. */
  dosNiveles: boolean
  municipioId: string
  zona: number | null
  /** Fecha del servicio, 'YYYY-MM-DD' en hora de Guatemala. */
  fecha: string
  turno: TurnoId
  /** Momento actual en ISO UTC. */
  ahora: string
}

export interface LineaCotizacion {
  concepto: string
  cantidad: number
  montoCentavos: Centavos
}

export type MotivoSinCotizacion =
  | 'fuera_de_zona'
  | 'dos_niveles'
  | 'domingo_sin_anticipacion'
  | 'paquete_no_alcanza'

export type CotizacionTarifario =
  | {
      ok: true
      tarifa: TarifaDia
      lineas: LineaCotizacion[]
      totalCentavos: Centavos
      ivaCentavos: Centavos
    }
  | { ok: false; motivo: MotivoSinCotizacion }

/**
 * Precio final de un servicio con la regla del tarifario: paquete base más los cuartos y
 * baños que pasen de lo incluido, más patio y mascotas. Los domingos usan su tarifa.
 * Devuelve el motivo cuando no se puede cotizar por sistema (el equipo la atiende a mano).
 */
export function cotizar(e: EntradaCotizacion): CotizacionTarifario {
  if (!zonaCubierta(e.municipioId, e.zona)) return { ok: false, motivo: 'fuera_de_zona' }
  if (e.dosNiveles) return { ok: false, motivo: 'dos_niveles' }

  const tarifa = tarifaDelDia(e.fecha)
  if (tarifa === 'domingo') {
    const faltanMs = Date.parse(inicioTurnoIso(e.fecha, e.turno)) - Date.parse(e.ahora)
    if (faltanMs < HORAS_ANTICIPACION_DOMINGO * 3_600_000) {
      return { ok: false, motivo: 'domingo_sin_anticipacion' }
    }
  }

  // Cocina y baños no limpia cuartos: con cuartos hay que pasar a Express o Esencial.
  if (paquete(e.paquete).cuartosIncluidos === 0 && e.cuartos > 0) {
    return { ok: false, motivo: 'paquete_no_alcanza' }
  }

  const lineas = lineasDePaquete(e.paquete, tarifa, e)
  const totalCentavos = lineas.reduce((s, l) => s + l.montoCentavos, 0)
  return { ok: true, tarifa, lineas, totalCentavos, ivaCentavos: ivaIncluido(totalCentavos) }
}
