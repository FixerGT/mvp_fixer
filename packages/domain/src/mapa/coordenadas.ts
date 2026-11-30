import { z } from 'zod'
import type { MunicipioId } from '../catalogo/municipios'
import { distanciaMetros } from '../util/geo'

/** Un punto en el mapa (grados decimales, WGS 84). */
export interface Coordenadas {
  lat: number
  lng: number
}

export const coordenadasSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
})

/** Centro de la Ciudad de Guatemala: vista inicial cuando no hay pin ni municipio conocido. */
export const CENTRO_GUATEMALA: Coordenadas = { lat: 14.6349, lng: -90.5069 }

/**
 * Centro aproximado de cada municipio del piloto. Solo sirve para abrir el mapa cerca de la
 * casa antes de que el cliente fije su pin; nunca se usa para medir la llegada.
 */
export const CENTRO_MUNICIPIO: Record<MunicipioId, Coordenadas> = {
  guatemala: CENTRO_GUATEMALA,
  'santa-catarina-pinula': { lat: 14.5686, lng: -90.4953 },
  'san-jose-pinula': { lat: 14.5461, lng: -90.4114 },
  'san-jose-del-golfo': { lat: 14.7631, lng: -90.3767 },
  palencia: { lat: 14.665, lng: -90.3583 },
  chinautla: { lat: 14.7083, lng: -90.4986 },
  'san-pedro-ayampuc': { lat: 14.7869, lng: -90.4511 },
  mixco: { lat: 14.6308, lng: -90.6064 },
  'san-pedro-sacatepequez': { lat: 14.6844, lng: -90.6431 },
  'san-juan-sacatepequez': { lat: 14.7189, lng: -90.6442 },
  'san-raymundo': { lat: 14.7642, lng: -90.5953 },
  chuarrancho: { lat: 14.8186, lng: -90.5131 },
  fraijanes: { lat: 14.4644, lng: -90.4408 },
  amatitlan: { lat: 14.4769, lng: -90.6158 },
  'villa-nueva': { lat: 14.5269, lng: -90.5875 },
  'villa-canales': { lat: 14.4817, lng: -90.5336 },
  'san-miguel-petapa': { lat: 14.5017, lng: -90.5583 },
}

export function centroMunicipio(id: MunicipioId | null | undefined): Coordenadas {
  return (id && CENTRO_MUNICIPIO[id]) || CENTRO_GUATEMALA
}

/** Distancia en metros entre dos puntos. */
export function distanciaEntre(a: Coordenadas, b: Coordenadas): number {
  return distanciaMetros(a.lat, a.lng, b.lat, b.lng)
}

/**
 * ¿El pin de la casa se movió lo suficiente para contar como otro lugar?
 * Solo cuenta mover un pin que ya existía; poner o quitar el pin no cambia el lugar
 * (el lugar lo definen el municipio, la zona y la dirección).
 */
export function pinMovido(
  antes: Coordenadas | null | undefined,
  despues: Coordenadas | null | undefined,
  umbralM: number,
): boolean {
  if (!antes || !despues) return false
  return distanciaEntre(antes, despues) > umbralM
}

const METROS_POR_GRADO_LAT = 111_320

/** Mueve un punto `norteM` metros al norte y `esteM` al este (negativos: sur y oeste). */
export function desplazar(c: Coordenadas, norteM: number, esteM: number): Coordenadas {
  const lat = c.lat + norteM / METROS_POR_GRADO_LAT
  const lng = c.lng + esteM / (METROS_POR_GRADO_LAT * Math.cos((c.lat * Math.PI) / 180))
  return redondear({ lat, lng })
}

/** Seis decimales (~10 cm): más precisión no sirve y ocupa espacio. */
export function redondear(c: Coordenadas): Coordenadas {
  const r = (n: number) => Math.round(n * 1e6) / 1e6
  return { lat: r(c.lat), lng: r(c.lng) }
}
