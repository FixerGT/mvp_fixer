import { aCentavos, type Centavos } from '@fixer/domain'

/**
 * Lee un monto escrito por el equipo ("350", "1,250.50", "Q 300") y lo pasa a centavos.
 * Devuelve null si no es un monto válido y positivo.
 */
export function leerMonto(texto: string): Centavos | null {
  const limpio = texto.replace(/[Qq\s,]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null
  const centavos = aCentavos(Number(limpio))
  return centavos > 0 ? centavos : null
}
