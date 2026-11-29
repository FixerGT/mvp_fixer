import { ZONA_HORARIA, type MetodoLlegada, type Solicitud } from '@fixer/domain'

/** Códigos que solo ve el cliente, el día del servicio (`codigosDeLlegada`). */
export interface CodigosLlegada {
  contenidoQr: string
  pin: string
}

/** Qué se muestra sobre la llegada de la persona asignada. */
export type VistaLlegada =
  | { tipo: 'oculta' }
  | { tipo: 'registrada'; hora: string; metodo: MetodoLlegada | null }
  | { tipo: 'bloqueada' }
  | { tipo: 'codigos'; codigos: CodigosLlegada }
  | { tipo: 'cargando' }
  | { tipo: 'otro-dia' }

const ESTADOS_CON_PERSONAL = new Set<Solicitud['estado']>([
  'asignada',
  'en_curso',
  'finalizada',
  'cerrada',
])

/**
 * Decide qué ver de la llegada.
 * `codigos`: undefined mientras se consultan; null si hoy no corresponde mostrarlos.
 * `hoy`: fecha de hoy en Guatemala, 'YYYY-MM-DD'.
 */
export function vistaLlegada(
  s: Pick<Solicitud, 'estado' | 'proveedorId' | 'llegada' | 'fecha'>,
  codigos: CodigosLlegada | null | undefined,
  hoy: string,
): VistaLlegada {
  if (!s.proveedorId || !ESTADOS_CON_PERSONAL.has(s.estado)) return { tipo: 'oculta' }
  const l = s.llegada
  if (l?.registradaEn)
    return { tipo: 'registrada', hora: horaGuatemala(l.registradaEn), metodo: l.metodo }
  if (s.estado !== 'asignada') return { tipo: 'oculta' }
  if (l?.bloqueada) return { tipo: 'bloqueada' }
  if (s.fecha !== hoy) return { tipo: 'otro-dia' }
  if (codigos === undefined) return { tipo: 'cargando' }
  return codigos ? { tipo: 'codigos', codigos } : { tipo: 'otro-dia' }
}

const hora = new Intl.DateTimeFormat('es-GT', {
  timeZone: ZONA_HORARIA,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

/** ISO UTC → "8:07 a. m.", en hora de Guatemala. */
export function horaGuatemala(iso: string): string {
  return hora.format(new Date(iso)).replace(/ | /g, ' ')
}

const COMO_SE_CONFIRMO: Record<MetodoLlegada, string> = {
  qr: 'confirmado con tu QR',
  pin: 'confirmado con tu PIN',
  manual: 'confirmado por nuestro equipo',
}

/** "Rosa llegó a las 8:07 a. m. · confirmado con tu QR" */
export function textoLlegada(
  nombre: string,
  horaLlegada: string,
  metodo: MetodoLlegada | null,
): string {
  const base = `${nombre} llegó a las ${horaLlegada}`
  return metodo ? `${base} · ${COMO_SE_CONFIRMO[metodo]}` : base
}

/** "1234" → "1 2 3 4", para que el lector de pantalla diga cada dígito. */
export function digitosSeparados(pin: string): string {
  return pin.split('').join(' ')
}
