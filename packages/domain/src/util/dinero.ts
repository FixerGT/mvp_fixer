/** Montos siempre en centavos de quetzal (enteros) para evitar errores de punto flotante. */
export type Centavos = number

export function aCentavos(quetzales: number): Centavos {
  if (!Number.isFinite(quetzales)) throw new Error('Monto inválido')
  return Math.round(quetzales * 100)
}

const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 125000 → "Q 1,250.00" (formato habitual en Guatemala). */
export function formatoQ(centavos: Centavos): string {
  if (!Number.isInteger(centavos)) throw new Error('Los montos se manejan en centavos enteros')
  const signo = centavos < 0 ? '-' : ''
  return `${signo}Q ${fmt.format(Math.abs(centavos) / 100)}`
}
