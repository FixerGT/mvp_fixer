/**
 * Cobertura del piloto: 17 municipios del departamento de Guatemala.
 * Fuente: formulario de cotización y postulación publicado en fixer.gt.
 */
export const MUNICIPIOS = [
  { id: 'guatemala', nombre: 'Guatemala', tieneZonas: true },
  { id: 'santa-catarina-pinula', nombre: 'Santa Catarina Pinula', tieneZonas: false },
  { id: 'san-jose-pinula', nombre: 'San José Pinula', tieneZonas: false },
  { id: 'san-jose-del-golfo', nombre: 'San José del Golfo', tieneZonas: false },
  { id: 'palencia', nombre: 'Palencia', tieneZonas: false },
  { id: 'chinautla', nombre: 'Chinautla', tieneZonas: false },
  { id: 'san-pedro-ayampuc', nombre: 'San Pedro Ayampuc', tieneZonas: false },
  { id: 'mixco', nombre: 'Mixco', tieneZonas: true },
  { id: 'san-pedro-sacatepequez', nombre: 'San Pedro Sacatepéquez', tieneZonas: false },
  { id: 'san-juan-sacatepequez', nombre: 'San Juan Sacatepéquez', tieneZonas: false },
  { id: 'san-raymundo', nombre: 'San Raymundo', tieneZonas: false },
  { id: 'chuarrancho', nombre: 'Chuarrancho', tieneZonas: false },
  { id: 'fraijanes', nombre: 'Fraijanes', tieneZonas: false },
  { id: 'amatitlan', nombre: 'Amatitlán', tieneZonas: false },
  { id: 'villa-nueva', nombre: 'Villa Nueva', tieneZonas: true },
  { id: 'villa-canales', nombre: 'Villa Canales', tieneZonas: false },
  { id: 'san-miguel-petapa', nombre: 'San Miguel Petapa', tieneZonas: false },
] as const

export type MunicipioId = (typeof MUNICIPIOS)[number]['id']
export const MUNICIPIO_IDS = MUNICIPIOS.map((m) => m.id) as [MunicipioId, ...MunicipioId[]]

export function nombreMunicipio(id: string): string {
  return MUNICIPIOS.find((m) => m.id === id)?.nombre ?? id
}

/** Zonas 1 a 25. `null` significa "No aplica / sin zona". */
export const ZONAS: readonly number[] = Array.from({ length: 25 }, (_, i) => i + 1)
