import { turno as datosTurno } from '../catalogo/turnos'
import type { EventoBitacora, Solicitud } from '../solicitud/tipos'
import { formatoQ } from '../util/dinero'
import { formatoDiaServicio, formatoMomento } from '../util/tiempo'

/**
 * Centro de avisos del cliente (y avisos cortos para el personal). Los avisos no se guardan aparte: salen de la bitácora de sus
 * solicitudes, así no se duplican datos. Cada aviso dice qué pasó y lleva a lo que corresponde.
 *
 * Privacidad: solo el nombre de pila del personal, el código del servicio, el día y el turno.
 * Nunca la dirección, teléfonos, códigos de llegada, montos de otros ni comentarios.
 *
 * Preparado para salir también por WhatsApp o push: `titulo` y `texto` son cortos y sin datos
 * sensibles, y `AVISOS_PARA_ENVIAR` marca los que vale la pena mandar fuera de Fixer. La bandeja
 * de salida vive en el backend; aquí solo se arma el aviso.
 */

export const TIPOS_AVISO = [
  'cotizacion_lista',
  'pago_verificado',
  'pago_rechazado',
  'persona_asignada',
  'persona_liberada',
  'fecha_cambiada',
  'en_camino',
  'llego',
  'termino',
  'recibo_listo',
  'reclamo_resuelto',
  'cancelada',
  // Para el personal:
  'servicio_nuevo',
  'servicio_otra_fecha',
  'servicio_liberado',
  'servicio_cancelado',
] as const
export type TipoAviso = (typeof TIPOS_AVISO)[number]

/** Los que también saldrían por WhatsApp o push cuando exista la bandeja de salida. */
export const AVISOS_PARA_ENVIAR: readonly TipoAviso[] = [
  'cotizacion_lista',
  'pago_rechazado',
  'persona_asignada',
  'persona_liberada',
  'fecha_cambiada',
  'en_camino',
  'termino',
  'cancelada',
  'servicio_nuevo',
  'servicio_otra_fecha',
  'servicio_liberado',
  'servicio_cancelado',
]

export interface AvisoCliente {
  /** El id del evento de la bitácora: estable, sirve para marcarlo como leído. */
  id: string
  tipo: TipoAviso
  solicitudId: string
  codigo: string
  en: string
  titulo: string
  texto: string
  /** A dónde lleva al tocarlo. */
  ruta: string
  leido: boolean
}

/** Cómo se nombra al personal ante el cliente: solo el nombre de pila. */
export type NombrePersonal = (proveedorId: string) => string | null

const pila = (nombre: string | null | undefined) => nombre?.trim().split(/\s+/)[0] || null

export const rutaServicioCliente = (solicitudId: string) => `/mi-hogar/servicios/${solicitudId}`
export const rutaReciboCliente = (solicitudId: string) => `/mi-hogar/servicios/${solicitudId}/recibo`

function cuando(fecha: string, turnoId: Solicitud['turno'], ahora: string): string {
  const t = datosTurno(turnoId)
  return `${formatoDiaServicio(fecha, ahora)}, entre ${t.inicio} y ${t.fin}`
}

const leerTexto = (o: Record<string, unknown> | null, clave: string): string | null => {
  const v = o?.[clave]
  return typeof v === 'string' ? v : null
}

/**
 * Un evento de la bitácora dicho al cliente, o null si no le toca verlo. Lo que hace el propio
 * cliente no le genera aviso (ya lo sabe), salvo lo que Fixer hace como consecuencia.
 */
export function avisoParaCliente(
  ev: EventoBitacora,
  s: Solicitud,
  nombrePersonal: NombrePersonal,
  ahora: string,
): Omit<AvisoCliente, 'leido'> | null {
  if (ev.entidad !== 'solicitud' || ev.entidadId !== s.id) return null
  const propio = ev.actor.tipo === 'cliente'
  const base = { id: ev.id, solicitudId: s.id, codigo: s.codigo, en: ev.en, ruta: rutaServicioCliente(s.id) }
  const personaId = leerTexto(ev.despues, 'proveedorId') ?? s.proveedorId
  const persona = (personaId && pila(nombrePersonal(personaId))) || 'Tu personal'

  switch (ev.accion) {
    case 'cotizar':
      return { ...base, tipo: 'cotizacion_lista', titulo: 'Tu precio está listo', texto: 'Revísalo y acéptalo para agendar.' }
    case 'verificar_comprobante':
      return { ...base, tipo: 'pago_verificado', titulo: 'Verificamos tu pago', texto: 'Ahora buscamos quién te atiende.' }
    case 'rechazar_comprobante':
      return { ...base, tipo: 'pago_rechazado', titulo: 'No pudimos verificar tu pago', texto: 'Sube otro comprobante.' }
    case 'asignar':
      return {
        ...base,
        tipo: 'persona_asignada',
        titulo: `${persona} te atenderá`,
        texto: `Llega ${cuando(s.fecha, s.turno, ahora)}.`,
      }
    case 'reprogramar': {
      const asignacion = ev.despues?.asignacion
      if (asignacion === 'se_libera') {
        const anterior = pila(nombrePersonal(leerTexto(ev.despues, 'proveedorAnteriorId') ?? '')) ?? 'Tu personal'
        return {
          ...base,
          tipo: 'persona_liberada',
          titulo: `${anterior} no puede en la nueva fecha`,
          texto: 'Te asignamos a otra persona y te avisamos.',
        }
      }
      if (propio) return null
      return { ...base, tipo: 'fecha_cambiada', titulo: 'Cambiamos la fecha de tu servicio', texto: 'Revisa el nuevo día y turno.' }
    }
    case 'salio_hacia_casa':
      return { ...base, tipo: 'en_camino', titulo: `${persona} va en camino`, texto: 'Mira cuánto le falta para llegar.' }
    case 'llegada':
    case 'llegada_manual':
      return { ...base, tipo: 'llego', titulo: `${persona} llegó a tu casa`, texto: 'Te avisamos cuando termine.' }
    case 'salida': {
      const hasta = s.verificacion.ventanaHasta
      return {
        ...base,
        tipo: 'termino',
        titulo: `${persona} terminó`,
        texto: hasta
          ? `Confirma que todo quedó bien antes de ${formatoMomento(hasta, ahora)}.`
          : 'Confirma que todo quedó bien.',
      }
    }
    case 'confirmacion':
    case 'ventana_vencida':
      return {
        ...base,
        tipo: 'recibo_listo',
        ruta: rutaReciboCliente(s.id),
        titulo: 'Tu recibo está listo',
        texto: ev.accion === 'ventana_vencida' ? 'Confirmamos tu servicio sin reclamos.' : 'Gracias por confirmar.',
      }
    case 'disputa_resuelta':
      return { ...base, tipo: 'reclamo_resuelto', titulo: 'Resolvimos tu reclamo', texto: 'Mira la resolución en tu servicio.' }
    case 'cancelar':
      if (propio) return null
      return { ...base, tipo: 'cancelada', titulo: 'Cancelamos tu solicitud', texto: 'Escríbenos si tienes dudas.' }
    default:
      return null
  }
}

/**
 * Avisos del cliente, del más nuevo al más viejo. `leidos` son los ids que ya abrió.
 * `limite` evita listas eternas; los más viejos se ven en el historial de cada servicio.
 */
export function avisosDelCliente(
  clienteId: string,
  solicitudes: readonly Solicitud[],
  bitacora: readonly EventoBitacora[],
  nombrePersonal: NombrePersonal,
  leidos: ReadonlySet<string>,
  ahora: string,
  limite = 50,
): AvisoCliente[] {
  const propias = new Map(solicitudes.filter((s) => s.clienteId === clienteId).map((s) => [s.id, s]))
  const avisos: AvisoCliente[] = []
  for (const ev of bitacora) {
    const s = ev.entidad === 'solicitud' ? propias.get(ev.entidadId) : undefined
    if (!s) continue
    const a = avisoParaCliente(ev, s, nombrePersonal, ahora)
    if (a) avisos.push({ ...a, leido: leidos.has(a.id) })
  }
  return masNuevosPrimero(avisos).slice(0, limite)
}

const rutaServicioPersonal = (solicitudId: string) => `/proveedor/servicio/${solicitudId}`

/**
 * Lo que la persona del personal necesita saber de los cambios que hacen el cliente o el equipo:
 * un servicio nuevo, otra fecha, que ya no le toca o que se canceló (y lo que recibe por eso).
 * Nunca quién calificó ni datos del cliente.
 */
export function avisoParaPersonal(
  ev: EventoBitacora,
  s: Solicitud,
  proveedorId: string,
  ahora: string,
): Omit<AvisoCliente, 'leido'> | null {
  if (ev.entidad !== 'solicitud' || ev.entidadId !== s.id) return null
  if (ev.actor.tipo === 'proveedor') return null
  const base = { id: ev.id, solicitudId: s.id, codigo: s.codigo, en: ev.en, ruta: rutaServicioPersonal(s.id) }
  switch (ev.accion) {
    case 'asignar':
      if (leerTexto(ev.despues, 'proveedorId') !== proveedorId) return null
      return { ...base, tipo: 'servicio_nuevo', titulo: 'Tienes un servicio nuevo', texto: `${s.codigo}, ${cuando(s.fecha, s.turno, ahora)}.` }
    case 'reprogramar': {
      if (leerTexto(ev.despues, 'proveedorAnteriorId') !== proveedorId) return null
      const a = ev.despues?.a as { fecha?: string; turno?: Solicitud['turno'] } | undefined
      if (ev.despues?.asignacion === 'se_libera') {
        return { ...base, ruta: '/proveedor', tipo: 'servicio_liberado', titulo: `${s.codigo} cambió de fecha`, texto: 'Ya no está en tu agenda: tenías otro servicio ese día.' }
      }
      const nueva = a?.fecha && a.turno ? cuando(a.fecha, a.turno, ahora) : 'otra fecha'
      return { ...base, tipo: 'servicio_otra_fecha', titulo: `${s.codigo} cambió de fecha`, texto: `Ahora es ${nueva}.` }
    }
    case 'cancelar': {
      if (s.proveedorId !== proveedorId || !['asignada', 'confirmada'].includes(s.cancelacion?.desdeEstado ?? '')) return null
      const parte = s.cancelacion?.cargo?.paraPersonalCentavos ?? 0
      return {
        ...base,
        ruta: '/proveedor',
        tipo: 'servicio_cancelado',
        titulo: `Se canceló ${s.codigo}`,
        texto: parte > 0 ? `Por cancelar tarde, recibes ${formatoQ(parte)}.` : 'Ya no está en tu agenda.',
      }
    }
    default:
      return null
  }
}

/** Avisos de una persona del personal sobre sus servicios (actuales o que tuvo). */
export function avisosDelPersonal(
  proveedorId: string,
  solicitudes: readonly Solicitud[],
  bitacora: readonly EventoBitacora[],
  leidos: ReadonlySet<string>,
  ahora: string,
  limite = 30,
): AvisoCliente[] {
  const porId = new Map(solicitudes.map((s) => [s.id, s]))
  const avisos: AvisoCliente[] = []
  for (const ev of bitacora) {
    const s = ev.entidad === 'solicitud' ? porId.get(ev.entidadId) : undefined
    if (!s) continue
    const a = avisoParaPersonal(ev, s, proveedorId, ahora)
    if (a) avisos.push({ ...a, leido: leidos.has(a.id) })
  }
  return masNuevosPrimero(avisos).slice(0, limite)
}

/** Por hora, del más nuevo al más viejo; a la misma hora, el que se anotó después en la bitácora. */
function masNuevosPrimero(avisos: AvisoCliente[]): AvisoCliente[] {
  return avisos
    .map((a, i) => ({ a, i }))
    .sort((x, y) => y.a.en.localeCompare(x.a.en) || y.i - x.i)
    .map((x) => x.a)
}

export function avisosSinLeer(avisos: readonly AvisoCliente[]): number {
  return avisos.filter((a) => !a.leido).length
}
