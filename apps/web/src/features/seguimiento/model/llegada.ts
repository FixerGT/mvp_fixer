import type { CodigosLlegada, MetodoLlegada, Solicitud } from '@fixer/domain'

/** Qué ve el cliente sobre la llegada mientras el servicio está asignado. */
export type VistaLlegada =
  | { tipo: 'oculta' }
  | { tipo: 'cargando' }
  /** El día del servicio: QR grande y código de respaldo. */
  | { tipo: 'codigos'; codigos: CodigosLlegada }
  /** Todavía no es el día: los códigos aparecen ese día. */
  | { tipo: 'otro-dia' }
  /** Se bloqueó por intentos fallidos: el equipo llama. */
  | { tipo: 'bloqueada' }

/**
 * Decide qué mostrar. La fecha la decide el repositorio: `codigos` es null si hoy no corresponde.
 * `codigos`: undefined mientras se consultan.
 */
export function vistaLlegada(
  s: Pick<Solicitud, 'estado' | 'verificacion'>,
  codigos: CodigosLlegada | null | undefined,
): VistaLlegada {
  if (s.estado !== 'asignada') return { tipo: 'oculta' }
  if (s.verificacion.bloqueada) return { tipo: 'bloqueada' }
  if (codigos === undefined) return { tipo: 'cargando' }
  return codigos ? { tipo: 'codigos', codigos } : { tipo: 'otro-dia' }
}

/** "4821" → "4 8 2 1", para que el lector de pantalla diga cada dígito. */
export function digitosSeparados(codigo: string): string {
  return codigo.split('').join(' ')
}

/** Cómo se confirmó la llegada, dicho al cliente. */
export function comoLlego(metodo: MetodoLlegada | undefined, codigo: 'correcto' | 'sin_codigo'): string {
  switch (metodo) {
    case 'qr':
      return 'Confirmado en persona con tu QR'
    case 'codigo':
      return 'Confirmado en persona con tu código'
    case 'manual':
      return 'Confirmado por nuestro equipo'
    case 'sin_codigo':
      return 'Llegó sin nadie en casa'
    default:
      return codigo === 'correcto' ? 'Confirmado en persona con el código' : 'Llegó sin nadie en casa'
  }
}
