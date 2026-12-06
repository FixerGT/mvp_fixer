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
    id: 'limpieza-basica',
    oficio: 'limpieza',
    nombre: 'Limpieza básica',
    descripcion: 'Barrer, trapear, sacudir, baños y cocina.',
    tipo: 'base',
    precioDesdeCentavos: null,
    minutosMinimos: 180,
    activo: true,
  },
  {
    id: 'limpieza-profunda',
    oficio: 'limpieza',
    nombre: 'Limpieza profunda',
    descripcion: 'Rincones, azulejos, electrodomésticos por dentro y ventanas.',
    tipo: 'base',
    precioDesdeCentavos: null,
    minutosMinimos: 240,
    activo: true,
  },
  {
    id: 'limpieza-mudanza',
    oficio: 'limpieza',
    nombre: 'Limpieza de mudanza',
    descripcion: 'Casa vacía, antes de entrar o después de salir.',
    tipo: 'base',
    precioDesdeCentavos: null,
    minutosMinimos: 300,
    activo: true,
  },
  {
    id: 'limpieza-recurrente',
    oficio: 'limpieza',
    nombre: 'Limpieza recurrente',
    descripcion: 'La misma limpieza todos los días, cada semana o cada quince días.',
    tipo: 'base',
    precioDesdeCentavos: null,
    minutosMinimos: 180,
    activo: true,
  },
  {
    id: 'extra-refrigerador',
    oficio: 'limpieza',
    nombre: 'Refrigerador',
    descripcion: 'Limpieza interior del refrigerador.',
    tipo: 'extra',
    precioDesdeCentavos: null,
    minutosMinimos: 30,
    activo: true,
  },
  {
    id: 'extra-horno',
    oficio: 'limpieza',
    nombre: 'Horno',
    descripcion: 'Limpieza del horno.',
    tipo: 'extra',
    precioDesdeCentavos: null,
    minutosMinimos: 25,
    activo: true,
  },
  {
    id: 'extra-ventanas',
    oficio: 'limpieza',
    nombre: 'Ventanas',
    descripcion: 'Limpieza de ventanas accesibles.',
    tipo: 'extra',
    precioDesdeCentavos: null,
    minutosMinimos: 40,
    activo: true,
  },
  {
    id: 'extra-planchado',
    oficio: 'limpieza',
    nombre: 'Planchado',
    descripcion: 'Planchado de ropa.',
    tipo: 'extra',
    precioDesdeCentavos: null,
    minutosMinimos: 45,
    activo: true,
  },
  {
    id: 'extra-closet',
    oficio: 'limpieza',
    nombre: 'Closet',
    descripcion: 'Organización y limpieza de closet.',
    tipo: 'extra',
    precioDesdeCentavos: null,
    minutosMinimos: 35,
    activo: true,
  },
]