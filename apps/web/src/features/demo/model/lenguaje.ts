/**
 * Palabras que no usamos con el cliente ni con Edgar (ver AGENTS.md):
 * se habla de "Fixer", "nuestro equipo", "tu teléfono".
 */
export const PALABRAS_PROHIBIDAS = [
  'app',
  'aplicación',
  'plataforma',
  'programa',
  'sistema',
  'crm',
] as const

/** Palabras prohibidas que aparecen en el texto, como palabra completa y sin importar mayúsculas. */
export function palabrasProhibidas(texto: string): string[] {
  const palabras: string[] = texto.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  return PALABRAS_PROHIBIDAS.filter((p) => palabras.includes(p))
}
