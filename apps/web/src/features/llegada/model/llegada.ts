import type { FixoConfig, Solicitud } from '@fixer/domain'

export type SituacionLlegada =
  /** Ya se registró (QR, PIN o a mano). */
  | 'registrada'
  /** El código se bloqueó por intentos fallidos. */
  | 'bloqueada'
  /** Asignada: se espera que la persona confirme con el código del cliente. */
  | 'esperando'
  /** Todavía no hay a quién esperar (no está asignada) o ya no aplica. */
  | 'no_aplica'

const CON_LLEGADA: readonly Solicitud['estado'][] = [
  'asignada',
  'en_curso',
  'finalizada',
  'cerrada',
]

/** ¿Se muestra la sección de llegada? Cuando hay datos de llegada o el servicio ya está asignado. */
export function mostrarLlegada(s: Pick<Solicitud, 'llegada' | 'estado'>): boolean {
  return s.llegada !== null || CON_LLEGADA.includes(s.estado)
}

export function situacionLlegada(s: Pick<Solicitud, 'llegada' | 'estado'>): SituacionLlegada {
  const l = s.llegada
  if (l?.registradaEn) return 'registrada'
  if (s.estado !== 'asignada') return 'no_aplica'
  if (l?.bloqueada) return 'bloqueada'
  return 'esperando'
}

/** "2 de 5 intentos fallidos" */
export function textoIntentos(fallidos: number, config: FixoConfig): string | null {
  if (fallidos <= 0) return null
  const max = config.llegada.intentosMaximos
  return `${fallidos} de ${max} ${max === 1 ? 'intento fallido' : 'intentos fallidos'}`
}
