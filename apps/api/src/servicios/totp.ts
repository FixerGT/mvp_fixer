import { eq } from 'drizzle-orm'
import {
  cifrarSecreto,
  descifrarSecreto,
  secretoNuevo,
  urlOtpauth,
  verificarTotp,
} from '../acceso/totp'
import { usuarios } from '../db/esquema'
import { camposDeError, falla, ok, registrarEvento, type Dependencias, type Resultado } from './base'
import { z } from 'zod'

/** Activar el segundo paso del equipo: primero se genera el secreto, luego se confirma con un código. */

export async function estadoTotp(
  deps: Dependencias,
  usuarioId: string,
): Promise<Resultado<{ activo: boolean; obligatorio: boolean }>> {
  const [u] = await deps.conexion.db
    .select({ activoEn: usuarios.totpActivoEn })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
  return ok({
    activo: Boolean(u?.activoEn),
    obligatorio: deps.config.totpAdminObligatorio,
  })
}

export async function iniciarTotp(
  deps: Dependencias,
  usuarioId: string,
): Promise<Resultado<{ secreto: string; otpauth: string }>> {
  const [u] = await deps.conexion.db.select().from(usuarios).where(eq(usuarios.id, usuarioId))
  if (!u) return falla('NO_ENCONTRADA', 'No encontramos tu cuenta.')
  // Cambiar un segundo paso ya activo exigiría el código actual: no se permite empezar de cero aquí.
  if (u.totpActivoEn) return falla('SIN_PERMISO', 'Ya activaste tu segundo paso.')
  const secreto = secretoNuevo()
  await deps.conexion.db
    .update(usuarios)
    .set({ totpSecreto: cifrarSecreto(deps.config.pepper, secreto), totpUltimoPaso: null })
    .where(eq(usuarios.id, usuarioId))
  return ok({ secreto, otpauth: urlOtpauth(secreto, u.nombre) })
}

const confirmarSchema = z.object({ codigo: z.string().trim().regex(/^\d{6}$/, 'Son 6 dígitos.') })

export async function confirmarTotp(
  deps: Dependencias,
  usuarioId: string,
  input: unknown,
): Promise<Resultado<{ activo: true }>> {
  const p = confirmarSchema.safeParse(input)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Revisa el código.', camposDeError(p.error))
  const [u] = await deps.conexion.db.select().from(usuarios).where(eq(usuarios.id, usuarioId))
  if (!u?.totpSecreto) return falla('NO_ENCONTRADA', 'Primero genera tu código de activación.')
  if (u.totpActivoEn) return falla('SIN_PERMISO', 'Ya activaste tu segundo paso.')
  const paso = verificarTotp(descifrarSecreto(deps.config.pepper, u.totpSecreto), p.data.codigo, deps.ahoraReal())
  if (paso === null) {
    return falla('DATOS_INVALIDOS', 'Ese código no es correcto.', {
      codigo: 'Ese código no es correcto. Revisa la hora de tu teléfono.',
    })
  }
  const ahora = deps.reloj()
  await deps.conexion.db.transaction(async (tx) => {
    await tx
      .update(usuarios)
      .set({ totpActivoEn: ahora, totpUltimoPaso: paso })
      .where(eq(usuarios.id, usuarioId))
    await registrarEvento(tx, deps.generarId(), {
      en: ahora,
      actor: { tipo: u.rol, id: usuarioId, nombre: u.nombre },
      accion: 'activar_segundo_paso',
      entidad: 'usuario',
      entidadId: usuarioId,
      antes: null,
      despues: { totp: true },
    })
  })
  return ok({ activo: true as const })
}
