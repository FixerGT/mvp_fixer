import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * Hora de pruebas. Solo con `FIXER_MODO_PRUEBAS=1` (que solo se permite en desarrollo): las
 * pruebas de navegador fijan la hora con la cabecera `X-Fixer-Reloj` y la API la usa en esa
 * petición, igual que el mock usa `__FIXER_RELOJ`. Así los flujos largos (día anterior, día del
 * servicio, ventana de 24 h) corren igual en los dos modos.
 */

const horaDePrueba = new AsyncLocalStorage<string>()

/** Reloj que respeta la hora de la petición de prueba, si la hay. */
export function relojConPruebas(base: () => string): () => string {
  return () => horaDePrueba.getStore() ?? base()
}

/** Corre `fn` con la hora fijada. */
export function conHoraDePrueba<T>(hora: string, fn: () => T): T {
  return horaDePrueba.run(hora, fn)
}

/** ISO UTC completo (`2026-11-30T15:00:00.000Z`). Cualquier otra cosa se ignora. */
export function horaValida(v: string | undefined): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(v)) return null
  const t = Date.parse(v)
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}
