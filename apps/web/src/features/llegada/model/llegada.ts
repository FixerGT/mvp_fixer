import type { FixoConfig, Llegada, MetodoLlegada, Solicitud } from '@fixer/domain'

export type SituacionLlegada =
  /** Asignada: se espera que la persona confirme con el QR o el código del cliente, o sin nadie. */
  | 'esperando'
  /** La confirmación en persona se bloqueó por intentos fallidos. */
  | 'bloqueada'
  /** Ya se registró, o todavía no aplica. */
  | 'no_aplica'

export function situacionLlegada(s: Pick<Solicitud, 'estado' | 'verificacion'>): SituacionLlegada {
  if (s.estado !== 'asignada' || s.verificacion.llegada) return 'no_aplica'
  return s.verificacion.bloqueada ? 'bloqueada' : 'esperando'
}

/** "2 de 5 intentos fallidos". null si no hay ninguno. */
export function textoIntentos(fallidos: number | undefined, config: FixoConfig): string | null {
  if (!fallidos || fallidos <= 0) return null
  const max = config.llegada.intentosMaximos
  return `${fallidos} de ${max} ${max === 1 ? 'intento fallido' : 'intentos fallidos'}`
}

export const ETIQUETA_METODO_LLEGADA: Record<MetodoLlegada, string> = {
  qr: 'En persona con el QR',
  codigo: 'En persona con el código',
  sin_codigo: 'Sin nadie en casa',
  manual: 'A mano por el equipo',
}

/** Cómo se confirmó una llegada (también las guardadas antes de que existiera el QR). */
export function metodoDeLlegada(l: Pick<Llegada, 'metodo' | 'codigo'>): MetodoLlegada {
  return l.metodo ?? (l.codigo === 'correcto' ? 'codigo' : 'sin_codigo')
}
