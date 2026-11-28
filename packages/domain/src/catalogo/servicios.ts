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
  /** Precio "desde". null = pendiente de confirmar por FIXO. */
  precioDesdeCentavos: number | null
  activo: boolean
}

export const SERVICIOS_INICIALES: ServicioCatalogo[] = [
  {
    id: 'limpieza-basica',
    oficio: 'limpieza',
    nombre: 'Limpieza básica',
    descripcion: 'Barrer, trapear, sacudir, baños y cocina.',
    precioDesdeCentavos: null,
    activo: true,
  },
  {
    id: 'limpieza-profunda',
    oficio: 'limpieza',
    nombre: 'Limpieza profunda',
    descripcion: 'Rincones, azulejos, electrodomésticos por dentro y ventanas.',
    precioDesdeCentavos: null,
    activo: true,
  },
  {
    id: 'limpieza-mudanza',
    oficio: 'limpieza',
    nombre: 'Limpieza de mudanza',
    descripcion: 'Casa vacía, antes de entrar o después de salir.',
    precioDesdeCentavos: null,
    activo: true,
  },
  {
    id: 'limpieza-recurrente',
    oficio: 'limpieza',
    nombre: 'Limpieza recurrente',
    descripcion: 'La misma limpieza cada semana o cada quince días.',
    precioDesdeCentavos: null,
    activo: true,
  },
]
