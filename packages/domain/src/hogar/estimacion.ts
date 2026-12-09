import {
  PAQUETES,
  lineasDePaquete,
  paquete,
  tarifaDelDia,
  type PaqueteId,
  type TarifaDia,
} from '../catalogo/tarifario'
import type { ServicioCatalogo } from '../catalogo/servicios'
import type { HogarSnapshot } from './tipos'

export type TamanoEstimado = 'pequeno' | 'mediano' | 'grande'

export interface FactorEstimacion {
  concepto: string
  efecto: string
}

export interface ResultadoEstimacion {
  tamano: TamanoEstimado
  horas: { min: number; max: number }
  personas: 1 | 2
  /** Precio del paquete con los cuartos y baños adicionales. null = se cotiza a mano. */
  montoDesdeCentavos: number | null
  factores: FactorEstimacion[]
}

function puntajeHogar(h: HogarSnapshot): number {
  let p =
    h.habitaciones * 2 +
    h.banos * 1.5 +
    Math.max(0, h.niveles - 1) * 2 +
    (h.tipo === 'apartamento' ? 0 : 1)
  if (h.mascotas) p += 0.75
  return p
}

function tamanoDesdePuntaje(p: number): TamanoEstimado {
  if (p <= 6) return 'pequeno'
  if (p <= 11) return 'mediano'
  return 'grande'
}

function esPaquete(id: string): id is PaqueteId {
  return PAQUETES.some((p) => p.id === id)
}

function factores(h: HogarSnapshot, servicio: ServicioCatalogo): FactorEstimacion[] {
  const f: FactorEstimacion[] = []
  if (!esPaquete(servicio.id)) return f
  const p = paquete(servicio.id)
  if (h.habitaciones > p.cuartosIncluidos && p.cuartosIncluidos > 0) {
    f.push({
      concepto: `${h.habitaciones} habitaciones`,
      efecto: `${h.habitaciones - p.cuartosIncluidos} cuarto(s) adicional(es)`,
    })
  }
  if (h.banos > p.banosIncluidos) {
    f.push({ concepto: `${h.banos} baños`, efecto: `${h.banos - p.banosIncluidos} baño(s) adicional(es)` })
  }
  if (h.niveles >= 2) {
    f.push({ concepto: `${h.niveles} niveles`, efecto: 'Casa de dos niveles: la cotizamos contigo' })
  }
  return f
}

/**
 * Estima tamaño, horas y el precio de un paquete según la vivienda: el paquete más los cuartos
 * y baños que pasen de lo incluido. La tarifa depende del día: pasa la fecha del servicio para
 * usar la de domingo. Las casas de dos niveles se cotizan a mano (`montoDesdeCentavos` es null).
 */
export function estimarServicio(
  hogar: HogarSnapshot,
  servicio: ServicioCatalogo,
  fecha?: string,
): ResultadoEstimacion {
  const tamano = tamanoDesdePuntaje(puntajeHogar(hogar))
  if (!esPaquete(servicio.id)) {
    const horas = servicio.minutosMinimos / 60
    return { tamano, horas: { min: horas, max: horas }, personas: 1, montoDesdeCentavos: null, factores: [] }
  }
  const p = paquete(servicio.id)
  const tarifa: TarifaDia = fecha ? tarifaDelDia(fecha) : 'semana'
  const montoDesdeCentavos =
    hogar.niveles >= 2
      ? null
      : lineasDePaquete(p.id, tarifa, {
          cuartos: p.cuartosIncluidos === 0 ? 0 : hogar.habitaciones,
          banos: hogar.banos,
          patio: false,
          mascotas: false,
        }).reduce((s, l) => s + l.montoCentavos, 0)

  return {
    tamano,
    horas: { min: p.horas, max: p.horas },
    personas: p.personas,
    montoDesdeCentavos,
    factores: factores(hogar, servicio),
  }
}
