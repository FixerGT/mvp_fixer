/** Contraseña de los clientes de ejemplo en la demo (no es una credencial real). */
export const CONTRASENA_DEMO_CLIENTES = 'fixer2026'

/**
 * PIN de demostración para todo el equipo interno en la demo del navegador.
 * No sustituye autenticación real en producción.
 */
export const PIN_DEMO_EQUIPO = '1234'

/** Hash SHA-256 en hex (solo para comparar en la demo con `crypto.subtle`). */
export async function hashContrasena(contrasena: string): Promise<string> {
  const data = new TextEncoder().encode(contrasena)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function contrasenaCoincide(contrasena: string, hashGuardado: string): Promise<boolean> {
  const hash = await hashContrasena(contrasena)
  return hash === hashGuardado
}