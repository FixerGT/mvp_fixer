/**
 * Calcula qué campos de primer nivel cambiaron entre dos objetos, para la bitácora.
 * Devuelve solo esos campos, con su valor anterior y nuevo.
 */
export function diferencias<T extends object>(
  antes: T,
  despues: T,
  ignorar: readonly string[] = [],
): { antes: Record<string, unknown> | null; despues: Record<string, unknown> | null } {
  const a = antes as Record<string, unknown>
  const d = despues as Record<string, unknown>
  const claves = new Set([...Object.keys(a), ...Object.keys(d)])
  const outA: Record<string, unknown> = {}
  const outD: Record<string, unknown> = {}
  for (const k of claves) {
    if (ignorar.includes(k)) continue
    if (JSON.stringify(a[k]) !== JSON.stringify(d[k])) {
      outA[k] = a[k] ?? null
      outD[k] = d[k] ?? null
    }
  }
  const vacio = Object.keys(outD).length === 0
  return { antes: vacio ? null : outA, despues: vacio ? null : outD }
}
