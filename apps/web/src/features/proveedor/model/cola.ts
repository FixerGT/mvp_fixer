import type { AccionInput } from '@fixer/domain'

export interface AccionEnCola {
  idempotencyKey: string
  solicitudId: string
  accion: AccionInput
  /** Hora del dispositivo al crear la acción */
  en: string
}

const memoria: Record<string, string> = {}

function leerCrudo(clave: string): string | null {
  if (typeof window !== 'undefined') {
    try {
      return window.localStorage.getItem(clave)
    } catch {
      return memoria[clave] ?? null
    }
  }
  return memoria[clave] ?? null
}

function escribirCrudo(clave: string, valor: string): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(clave, valor)
      return
    } catch {
      /* fallback */
    }
  }
  memoria[clave] = valor
}

export function leerCola(clave: string): AccionEnCola[] {
  try {
    const crudo = leerCrudo(clave)
    if (!crudo) return []
    const lista = JSON.parse(crudo) as AccionEnCola[]
    return Array.isArray(lista) ? lista : []
  } catch {
    return []
  }
}

export function guardarCola(clave: string, lista: AccionEnCola[]): void {
  escribirCrudo(clave, JSON.stringify(lista))
}

/** Agrega sin duplicar la misma idempotencyKey. */
export function encolar(clave: string, item: AccionEnCola): void {
  const lista = leerCola(clave)
  if (lista.some((x) => x.idempotencyKey === item.idempotencyKey)) return
  guardarCola(clave, [...lista, item])
}

export function quitarDeCola(clave: string, idempotencyKey: string): void {
  guardarCola(
    clave,
    leerCola(clave).filter((x) => x.idempotencyKey !== idempotencyKey),
  )
}

export type EjecutarCola = (
  solicitudId: string,
  accion: AccionInput,
) => Promise<{ ok: boolean }>

/** Reintenta en orden; deja en cola lo que falle si no hay conexión. */
export async function drenarCola(
  clave: string,
  ejecutar: EjecutarCola,
  online: boolean,
): Promise<void> {
  if (!online) return
  const pendientes = leerCola(clave)
  for (const item of pendientes) {
    const r = await ejecutar(item.solicitudId, item.accion)
    if (r.ok) quitarDeCola(clave, item.idempotencyKey)
  }
}