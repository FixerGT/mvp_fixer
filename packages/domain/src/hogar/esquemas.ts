import { z } from 'zod'
import { MUNICIPIO_IDS } from '../catalogo/municipios'
import { inmuebleSchema } from '../solicitud/esquemas'

const texto = (max: number) => z.string().trim().max(max)

/** Inmueble en Mi hogar: rangos que el cliente puede elegir. */
export const inmuebleHogarSchema = inmuebleSchema.extend({
  habitaciones: z.number().int().min(1).max(8),
  banos: z.number().int().min(1).max(6),
  niveles: z.number().int().min(1).max(4),
})

/** Propiedad completa al guardar en el repositorio. */
export const propiedadSchema = z.object({
  id: z.string().min(1).max(64),
  clienteId: z.string().min(1).max(64),
  alias: texto(60).min(1, 'Escribe un nombre corto'),
  inmueble: inmuebleHogarSchema,
  metrosCuadrados: z.number().int().min(20).max(2000).nullable(),
  municipioId: z.enum(MUNICIPIO_IDS),
  zona: z.number().int().min(1).max(25).nullable(),
  direccion: texto(200).min(5, 'Escribe la dirección'),
  referencias: texto(200).default(''),
  creadaEn: z.string().min(1),
  actualizadaEn: z.string().min(1),
})

export type PropiedadValidada = z.output<typeof propiedadSchema>