import type { TurnoId } from '../catalogo/turnos'
import type { FixoConfig } from '../config/fixo.config'
import { sumarDias } from '../util/tiempo'
import type { NuevaSolicitudInput } from './esquemas'
import { modoDe } from './modos'
import type { Solicitud } from './tipos'

/**
 * «Repetir la última»: un toque desde Mi hogar crea una solicitud igual a la última (misma casa,
 * servicio, extras, forma de pago, notas y forma de elegir a la persona). Solo se confirma la
 * fecha y el turno. Si la última la hizo alguien, se le pide a esa misma persona primero.
 */
export function ultimaParaRepetir(solicitudes: readonly Solicitud[]): Solicitud | null {
  return (
    solicitudes
      .filter((s) => s.estado !== 'cancelada')
      .slice()
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))[0] ?? null
  )
}

/** El mismo día de la semana que la última, desde mañana en adelante. */
export function fechaParaRepetir(ultima: Pick<Solicitud, 'fecha'>, hoy: string): string {
  let f = ultima.fecha
  const minima = sumarDias(hoy, 1)
  while (f < minima) f = sumarDias(f, 7)
  return f
}

export function entradaParaRepetir(
  ultima: Solicitud,
  datos: { fecha: string; turno: TurnoId; idempotencyKey: string },
  /** Modos disponibles hoy: si el de la última ya no está, se usa el predeterminado. */
  config?: Pick<FixoConfig, 'modos'>,
): NuevaSolicitudInput {
  const previo = modoDe(ultima)
  const modo = !config || config.modos.disponibles.includes(previo) ? previo : config.modos.predeterminado
  return {
    idempotencyKey: datos.idempotencyKey,
    hogarId: ultima.hogarId,
    items: ultima.items.map((i) => ({ ...i })),
    fecha: datos.fecha,
    turno: datos.turno,
    metodoPago: ultima.metodoPago,
    aceptaPrivacidad: true,
    modo,
    personaPreferidaId: modo === 'rapido' ? (ultima.proveedorId ?? ultima.personaPreferidaId ?? null) : null,
    precioSugeridoCentavos: modo === 'ofertas' ? (ultima.publicacion?.precioSugeridoCentavos ?? null) : null,
    ...(ultima.notas ? { notas: ultima.notas } : {}),
  }
}
