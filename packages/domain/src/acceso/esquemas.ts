import { z } from 'zod'
import { esTelefonoGT, normalizarTelefono } from '../util/telefono'

const correoOpcional = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => {
    const t = (v ?? '').trim()
    return t === '' ? null : t
  })
  .pipe(z.union([z.null(), z.email({ error: 'Escribe un correo válido.' })]))

export const crearCuentaSchema = z.object({
  nombre: z.string().trim().min(2, 'Escribe tu nombre.'),
  telefono: z
    .string()
    .transform(normalizarTelefono)
    .refine(esTelefonoGT, 'Escribe un teléfono de Guatemala de 8 dígitos.'),
  correo: correoOpcional,
  contrasena: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.'),
})

export type CrearCuentaInput = z.infer<typeof crearCuentaSchema>

export const iniciarSesionSchema = z
  .object({
    telefono: z
      .string()
      .optional()
      .transform((v) => (v?.trim() ? normalizarTelefono(v) : undefined)),
    correo: z
      .string()
      .optional()
      .transform((v) => {
        const t = v?.trim()
        return t ? t.toLowerCase() : undefined
      }),
    contrasena: z.string().min(1, 'Escribe tu contraseña.'),
  })
  .superRefine((data, ctx) => {
    const tieneTel = data.telefono && esTelefonoGT(data.telefono)
    const tieneCorreo = data.correo && z.email().safeParse(data.correo).success
    if (!tieneTel && !tieneCorreo) {
      ctx.addIssue({
        code: 'custom',
        message: 'Escribe tu teléfono de 8 dígitos o tu correo.',
        path: ['telefono'],
      })
    }
  })

/** Entrada del repositorio; el esquema normaliza teléfono y correo al validar. */
export type IniciarSesionClienteInput = {
  telefono?: string
  correo?: string | null
  contrasena: string
}

export const iniciarSesionProveedorSchema = z.object({
  telefono: z
    .string()
    .transform(normalizarTelefono)
    .refine(esTelefonoGT, 'Escribe un teléfono de Guatemala de 8 dígitos.'),
  codigo: z.string().regex(/^\d{6}$/, 'El código tiene 6 dígitos.'),
})

export type IniciarSesionProveedorInput = z.infer<typeof iniciarSesionProveedorSchema>