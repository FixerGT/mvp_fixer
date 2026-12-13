import { z } from 'zod'
import { esTelefonoGT, normalizarTelefono } from '../util/telefono'
import { REGLAS_ACCESO, TIPOS_CUENTA } from './codigo'

const telefonoGT = z
  .string()
  .transform(normalizarTelefono)
  .refine(esTelefonoGT, 'Escribe un teléfono de Guatemala de 8 dígitos.')

const tipoCuenta = z.enum(TIPOS_CUENTA)

export const solicitarCodigoSchema = z.object({
  tipo: tipoCuenta,
  telefono: telefonoGT,
})

export type SolicitarCodigoInput = z.input<typeof solicitarCodigoSchema>

export const verificarCodigoSchema = z.object({
  tipo: tipoCuenta,
  telefono: telefonoGT,
  codigo: z
    .string()
    .trim()
    .regex(
      new RegExp(`^\\d{${REGLAS_ACCESO.digitosCodigo}}$`),
      `El código tiene ${REGLAS_ACCESO.digitosCodigo} dígitos.`,
    ),
  /** Código de la app de autenticación. Solo lo pide el equipo que ya activó su segundo paso. */
  totp: z.string().trim().max(6).optional(),
})

export type VerificarCodigoInput = z.input<typeof verificarCodigoSchema>

export const nombreClienteSchema = z.string().trim().min(2, 'Escribe tu nombre.').max(80)

/**
 * Alta del cliente después de verificar su teléfono. El teléfono sale del permiso de alta,
 * no de lo que se escribe aquí: así nadie crea una cuenta con un teléfono ajeno.
 */
export const crearCuentaSchema = z.object({
  permisoAlta: z.string().min(1, 'Vuelve a verificar tu teléfono.'),
  nombre: nombreClienteSchema,
})

export type CrearCuentaInput = z.input<typeof crearCuentaSchema>
