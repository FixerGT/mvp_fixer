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
  montoDesdeCentavos: number | null
  factores: FactorEstimacion[]
}

const MULT_SERVICIO: Record<string, number> = {
  'limpieza-basica': 1,
  'limpieza-recurrente': 1.12,
  'limpieza-profunda': 1.38,
  'limpieza-mudanza': 1.55,
}

const FACTOR_TAMANO_PRECIO: Record<TamanoEstimado, number> = {
  pequeno: 1,
  mediano: 1.35,
  grande: 1.75,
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

function horasBase(tamano: TamanoEstimado): { min: number; max: number } {
  switch (tamano) {
    case 'pequeno':
      return { min: 3, max: 4 }
    case 'mediano':
      return { min: 4, max: 6 }
    case 'grande':
      return { min: 6, max: 9 }
  }
}

function factores(h: HogarSnapshot, servicio: ServicioCatalogo): FactorEstimacion[] {
  const f: FactorEstimacion[] = []
  if (h.habitaciones >= 4) {
    f.push({
      concepto: `${h.habitaciones} habitaciones`,
      efecto: 'Más tiempo en cuartos y closets',
    })
  }
  if (h.banos >= 2) {
    f.push({ concepto: `${h.banos} baños`, efecto: 'Baños adicionales' })
  }
  if (h.niveles >= 2) {
    f.push({ concepto: `${h.niveles} niveles`, efecto: 'Escaleras y otra planta' })
  }
  if (h.mascotas) {
    f.push({ concepto: 'Mascotas', efecto: 'Pelos y áreas extra' })
  }
  const mult = MULT_SERVICIO[servicio.id] ?? 1.1
  if (mult > 1) {
    f.push({ concepto: servicio.nombre, efecto: 'Tipo de limpieza más exigente' })
  }
  return f
}

/**
 * Estima tamaño, horas, personas y un monto "desde" a partir del hogar.
 * Si el servicio no tiene precio confirmado, `montoDesdeCentavos` es null.
 */
export function estimarServicio(hogar: HogarSnapshot, servicio: ServicioCatalogo): ResultadoEstimacion {
  const puntaje = puntajeHogar(hogar)
  const tamano = tamanoDesdePuntaje(puntaje)
  const mult = MULT_SERVICIO[servicio.id] ?? 1.1
  const base = horasBase(tamano)
  const minH = Math.round(base.min * mult * 10) / 10
  const maxH = Math.round(base.max * mult * 10) / 10
  const personas: 1 | 2 = tamano === 'grande' || maxH >= 7 ? 2 : 1

  let montoDesdeCentavos: number | null = null
  if (servicio.precioDesdeCentavos != null) {
    montoDesdeCentavos = Math.round(servicio.precioDesdeCentavos * FACTOR_TAMANO_PRECIO[tamano] * mult)
  }

  return {
    tamano,
    horas: { min: minH, max: maxH },
    personas,
    montoDesdeCentavos,
    factores: factores(hogar, servicio),
  }
}