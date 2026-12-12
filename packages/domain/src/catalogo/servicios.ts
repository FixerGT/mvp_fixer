/**
 * Tipos de limpieza del piloto. Nombres y tarifario finales están PENDIENTES de FIXO:
 * `precioDesdeCentavos` es null hasta que FIXO lo confirme (no se inventan montos).
 */
export const OFICIOS = [
  { id: 'limpieza', nombre: 'Limpieza', estado: 'disponible' },
  { id: 'plomeria', nombre: 'Plomería', estado: 'pronto' },
  { id: 'electricidad', nombre: 'Electricidad', estado: 'pronto' },
  { id: 'albanileria', nombre: 'Albañilería', estado: 'pronto' },
] as const

export type OficioId = (typeof OFICIOS)[number]['id']

export interface ServicioCatalogo {
  id: string
  oficio: OficioId
  nombre: string
  descripcion: string
  tipo: 'base' | 'extra'
  /** Precio "desde". null = pendiente de confirmar por FIXO. */
  precioDesdeCentavos: number | null
  /** Duración mínima en sitio (servicio base) o tiempo extra estimado. */
  minutosMinimos: number
  activo: boolean
}

export const SERVICIOS_INICIALES: ServicioCatalogo[] = [
  {
    id: 'cocina-banos',
    oficio: 'limpieza',
    nombre: 'Cocina y baños limpios',
    descripcion: '1 cocina y 1 baño, hasta 2 horas.',
    tipo: 'base',
    precioDesdeCentavos: 12_900,
    minutosMinimos: 120,
    activo: true,
  },
  {
    id: 'express',
    oficio: 'limpieza',
    nombre: 'Express',
    descripcion: 'Mantenimiento: hasta 3 cuartos y 2 baños, hasta 4 horas.',
    tipo: 'base',
    precioDesdeCentavos: 31_900,
    minutosMinimos: 240,
    activo: true,
  },
  {
    id: 'esencial',
    oficio: 'limpieza',
    nombre: 'Esencial',
    descripcion: 'A fondo: hasta 5 cuartos y 2 baños, jornada de 8 horas.',
    tipo: 'base',
    precioDesdeCentavos: 54_900,
    minutosMinimos: 480,
    activo: true,
  },
  {
    id: 'extra-patio',
    oficio: 'limpieza',
    nombre: 'Patio hasta 20 m²',
    descripcion: '1 hora: barrer, recoger hojas, lavar y sacar la basura.',
    tipo: 'extra',
    precioDesdeCentavos: 6_900,
    minutosMinimos: 60,
    activo: true,
  },
  {
    id: 'extra-mascotas',
    oficio: 'limpieza',
    nombre: 'Área de mascotas',
    descripcion: '1 hora: recoger desechos, lavar, desinfectar y quitar olores.',
    tipo: 'extra',
    precioDesdeCentavos: 7_900,
    minutosMinimos: 60,
    activo: true,
  },
]
