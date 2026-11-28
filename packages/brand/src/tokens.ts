/**
 * Tokens de marca de Fixer. Fuente única para web (CSS) y, después, la app móvil (Expo).
 * Concepto: "El clic" — resolver un problema de la casa en un clic.
 */
export const color = {
  anil: '#3B33E6',
  anilOscuro: '#17155E',
  anilClaro: '#E6E5FF',
  cielo: '#EEF1FF',
  sol: '#FFB81C',
  solClaro: '#FFF0C7',
  solOscuro: '#6B4800',
  coral: '#FF5A47',
  coralClaro: '#FFE3DF',
  coralOscuro: '#9E2416',
  fondo: '#F8F8FF',
  tinta: '#14123F',
  tenue: '#4A4970',
  linea: '#DCDBF0',
  suave: '#F3F2FF',
  blanco: '#FFFFFF',
  exito: '#0F7B4B',
  exitoClaro: '#DDF5E9',
} as const

/** Escala de espacio en px: 4 8 12 16 24 32 48 64 96 128. */
export const espacio = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128] as const

export const radio = { control: 8, tarjeta: 16, pildora: 999 } as const

export const fuente = {
  /** Títulos */
  titulo: 'Gabarito',
  /** Texto del sitio */
  texto: 'Figtree',
  /** Pantallas de producto */
  producto: 'Onest',
} as const

export const movimiento = {
  /** Curvas de marca: entrada decidida, salida suave. */
  curva: { clic: 'cubic-bezier(.34,1.56,.64,1)', salida: 'cubic-bezier(.16,1,.3,1)' },
  duracion: { rapida: 150, base: 300, lenta: 600 },
} as const
