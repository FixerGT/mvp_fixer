/**
 * Cuánto falta para responder un servicio ofrecido. Solo da formato: el plazo lo pone el dominio
 * (`venceEn`) y el vencimiento lo aplica el repositorio.
 */
export interface Plazo {
  vencido: boolean
  /** Minutos que faltan, redondeados hacia arriba. 0 si ya venció. */
  minutos: number
  /** "42 min", "1 h 5 min" o "2 h". Vacío si ya venció. */
  resto: string
  /** Quedan 15 minutos o menos. */
  urgente: boolean
}

export function plazoRestante(venceEn: string, ahora: Date): Plazo {
  const ms = new Date(venceEn).getTime() - ahora.getTime()
  if (!Number.isFinite(ms) || ms <= 0) return { vencido: true, minutos: 0, resto: '', urgente: true }
  const minutos = Math.ceil(ms / 60_000)
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  const resto = h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`
  return { vencido: false, minutos, resto, urgente: minutos <= 15 }
}
