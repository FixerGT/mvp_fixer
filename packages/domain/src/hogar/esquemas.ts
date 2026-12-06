import { z } from 'zod'
import { MUNICIPIO_IDS } from '../catalogo/municipios'
import { esTelefonoGT, normalizarTelefono } from '../util/telefono'

const texto = (max: number) => z.string().trim().max(max)

export const personaConfianzaSchema = z.object({
  id: z.string().min(1).max(64),
  nombre: texto(80).min(2, 'Escribe el nombre'),
  telefono: z
    .string()
    .refine(esTelefonoGT, 'Número de 8 dígitos')
    .transform(normalizarTelefono),
  relacion: z.enum(['empleada', 'conserje', 'familiar', 'vecino', 'otro']),
})

const accesoSchema = z.object({
  tipo: z.enum(['directo', 'garita', 'recepcion']),
  instrucciones: texto(300).default(''),
})

const privadoHogarSchema = z.object({
  direccion: texto(200).min(5, 'Escribe la dirección'),
  referencias: texto(200).default(''),
  acceso: accesoSchema,
  coordenadas: z
    .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .nullable(),
  personasDeConfianza: z.array(personaConfianzaSchema).max(10).default([]),
})

/** Hogar completo al guardar en el repositorio. */
export const hogarSchema = z.object({
  id: z.string().min(1).max(64),
  clienteId: z.string().min(1).max(64),
  alias: texto(60).min(1, 'Escribe un nombre corto'),
  tipo: z.enum(['casa', 'apartamento']),
  habitaciones: z.number().int().min(1).max(8),
  banos: z.number().int().min(1).max(6),
  niveles: z.number().int().min(1).max(4),
  mascotas: z.boolean(),
  ubicacion: z.object({
    municipioId: z.enum(MUNICIPIO_IDS),
    zona: z
      .number()
      .int('La zona va del 1 al 25.')
      .min(1, 'La zona va del 1 al 25.')
      .max(25, 'La zona va del 1 al 25.')
      .nullable(),
  }),
  privado: privadoHogarSchema,
  archivada: z.boolean(),
  creadaEn: z.string().min(1),
  actualizadaEn: z.string().min(1),
})

export type HogarValidado = z.output<typeof hogarSchema>

export const inmuebleHogarSchema = hogarSchema.pick({
  tipo: true,
  habitaciones: true,
  banos: true,
  niveles: true,
  mascotas: true,
})

/** Datos para crear la primera casa al abrir cuenta (sin id ni fechas). */
export const nuevoHogarSchema = hogarSchema.omit({
  id: true,
  clienteId: true,
  archivada: true,
  creadaEn: true,
  actualizadaEn: true,
})

export type NuevoHogarInput = z.input<typeof nuevoHogarSchema>
export type NuevoHogarValidado = z.output<typeof nuevoHogarSchema>