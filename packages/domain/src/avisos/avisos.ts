import { turno as datosTurno } from '../catalogo/turnos'
import type { EventoBitacora, Solicitud } from '../solicitud/tipos'
import { formatoDiaServicio, formatoMomento } from '../util/tiempo'

/**
 * Centro de avisos del cliente. Los avisos no se guardan aparte: salen de la bitácora de sus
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
  return avisos.sort((a, b) => b.en.localeCompare(a.en) || b.id.localeCompare(a.id)).slice(0, limite)
}

export function avisosSinLeer(avisos: readonly AvisoCliente[]): number {
  return avisos.filter((a) => !a.leido).length
}
