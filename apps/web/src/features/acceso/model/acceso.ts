import { REGLAS_ACCESO, normalizarTelefono } from '@fixer/domain'
import type { ErrorRepo } from '@fixer/data'

/** "41230011" o "+502 4123-0011" → "4123 0011" mientras se escribe. */
export function formatearTelefono(valor: string): string {
  const d = normalizarTelefono(valor).slice(0, 8)
  return d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d
}

/** Solo dígitos, como mucho los del código. */
export function limpiarCodigo(valor: string): string {
  return valor.replace(/\D/g, '').slice(0, REGLAS_ACCESO.digitosCodigo)
}

/** Mensajes en lenguaje simple para lo que puede salir mal al entrar. */
export const MENSAJES_ACCESO = {
  telefono: 'Escribe tu teléfono de 8 dígitos.',
  codigo: `El código tiene ${REGLAS_ACCESO.digitosCodigo} dígitos.`,
  general: 'No pudimos continuar. Inténtalo otra vez.',
} as const

/**
 * Traduce un error del repositorio a un mensaje para la persona.
 * Los errores del código (vencido, intentos, límite por hora, sin cuenta) ya vienen en lenguaje simple.
 */
export function mensajeAcceso(error: ErrorRepo, campo: 'telefono' | 'codigo' | 'alta'): string {
  if (error.codigo === 'DATOS_INVALIDOS') {
    if (campo === 'telefono' && error.campos.telefono) return MENSAJES_ACCESO.telefono
    if (campo === 'codigo' && error.campos.codigo) return MENSAJES_ACCESO.codigo
    return Object.values(error.campos)[0] ?? MENSAJES_ACCESO.general
  }
  return error.mensaje || MENSAJES_ACCESO.general
}

/** El código de prueba solo se ve con el modo de prueba encendido (`NEXT_PUBLIC_FIXER_MOCK=1`). */
export function mostrarCodigoDePrueba(): boolean {
  return process.env.NEXT_PUBLIC_FIXER_MOCK === '1'
}
