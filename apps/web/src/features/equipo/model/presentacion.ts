import { formatoFechaServicio, type Inmueble } from '@fixer/domain'

/** "Casa · 3 habitaciones · 2 baños · 2 niveles · con mascotas". */
export function resumenInmueble(i: Inmueble): string {
  return [
    i.tipo === 'casa' ? 'Casa' : 'Apartamento',
    `${i.habitaciones} ${i.habitaciones === 1 ? 'habitación' : 'habitaciones'}`,
    `${i.banos} ${i.banos === 1 ? 'baño' : 'baños'}`,
    i.niveles > 1 ? `${i.niveles} niveles` : null,
    i.mascotas ? 'con mascotas' : 'sin mascotas',
  ]
    .filter(Boolean)
    .join(' · ')
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** "Hoy", "Mañana" o "Jueves, 3 de diciembre". Ambas fechas son 'YYYY-MM-DD' de Guatemala. */
export function etiquetaDia(fecha: string, hoy: string): string {
  const dias = Math.round(
    (Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000,
  )
  if (dias === 0) return 'Hoy'
  if (dias === 1) return 'Mañana'
  return mayuscula(formatoFechaServicio(fecha))
}
