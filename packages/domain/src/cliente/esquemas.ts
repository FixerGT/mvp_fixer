import { z } from 'zod'
import { MUNICIPIO_IDS } from '../catalogo/municipios'
import { inmuebleSchema, telefonoSchema } from '../solicitud/esquemas'

export const nombreClienteSchema = z.string().trim().min(2, 'Escribe tu nombre').max(80)

export const solicitarCodigoSchema = z.object({ telefono: telefonoSchema })

export const verificarCodigoSchema = z.object({
  telefono: telefonoSchema,
  codigo: z.string().trim().regex(/^\d{6}$/, 'El código tiene 6 dígitos'),
})

/** Lo que el cliente escribe para guardar una dirección. */
export const direccionSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  alias: z.string().trim().min(2, 'Ponle un nombre, como "Casa"').max(40),
  municipioId: z.enum(MUNICIPIO_IDS),
  zona: z.number().int().min(1).max(25).nullable(),
  direccion: z.string().trim().min(5, 'Escribe la dirección').max(200),
  referencias: z.string().trim().max(200).default(''),
  inmueble: inmuebleSchema,
})
export type DireccionInput = z.input<typeof direccionSchema>
