import {
  accesoChat,
  contarNoLeidos,
  marcarLeidos,
  mensajesVencidos,
  mensajesVisibles,
  nombreEnChat,
  prepararMensaje,
  sincronizarChat,
  type Actor,
  type EventoNuevo,
  type FixoConfig,
  type NoLeidosChat,
  type RegistroChat,
  type Solicitud,
} from '@fixer/domain'
import type { Conversacion, MensajeEnviado, ResultadoRepo } from '../repositorio'
import type { EstadoDemo } from './mock-repository'

/**
 * Piezas del mock para el chat del servicio. Funciones puras sobre el estado: la clase solo
 * las conecta y guarda. Las reglas vienen del dominio.
 */

const NO_ENCONTRADA = {
  ok: false as const,
  error: { codigo: 'NO_ENCONTRADA' as const, mensaje: 'No encontramos el servicio.' },
}

function solicitudEn(e: EstadoDemo, id: string): Solicitud | null {
  return e.solicitudes.find((s) => s.id === id) ?? null
}

/** Nombre completo de la cuenta que escribe; en el chat se guarda solo el de pila. */
function nombreDeCuenta(e: EstadoDemo, actor: Actor): string {
  if (actor.tipo === 'cliente') return (e.clientes ?? []).find((c) => c.id === actor.id)?.nombre ?? actor.nombre
  if (actor.tipo === 'proveedor') return e.proveedores.find((p) => p.id === actor.id)?.nombre ?? actor.nombre
  return actor.nombre
}

function participantes(e: EstadoDemo, s: Solicitud): Conversacion['participantes'] {
  const cliente = (e.clientes ?? []).find((c) => c.id === s.clienteId)?.nombre ?? 'Cliente'
  const personal = s.proveedorId ? e.proveedores.find((p) => p.id === s.proveedorId)?.nombre : null
  return { cliente: nombreEnChat(cliente), personal: personal ? nombreEnChat(personal) : null }
}

/**
 * Pone al día la bitácora del chat («se abrió», «cambió la persona», «se cerró») y borra los
 * mensajes que pasaron la retención. Devuelve null si no cambió nada.
 */
export function chatsAlDia(
  e: EstadoDemo,
  ahora: string,
  config: FixoConfig,
): { estado: EstadoDemo; eventos: EventoNuevo[] } | null {
  const chats: Record<string, RegistroChat> = { ...(e.chats ?? {}) }
  let mensajes = e.mensajes ?? []
  const eventos: EventoNuevo[] = []
  let cambio = false

  for (const s of e.solicitudes) {
    const previo = chats[s.id]
    const r = sincronizarChat(s, previo, ahora, config)
    if (previo?.estado !== r.registro.estado || previo?.proveedorId !== r.registro.proveedorId) {
      chats[s.id] = r.registro
      cambio = true
    }
    eventos.push(...r.eventos)

    if (mensajesVencidos(s, ahora, config)) {
      const cantidad = mensajes.filter((m) => m.solicitudId === s.id).length
      if (cantidad > 0) {
        mensajes = mensajes.filter((m) => m.solicitudId !== s.id)
        eventos.push({
          en: ahora,
          actor: { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' },
          accion: 'chat_mensajes_borrados',
          entidad: 'solicitud',
          entidadId: s.id,
          antes: null,
          despues: { cantidad, retencionDias: config.chat.retencionDias },
        })
      }
    }
  }

  if (!cambio && eventos.length === 0) return null
  return { estado: { ...e, chats, mensajes }, eventos }
}

export function conversacionEn(
  e: EstadoDemo,
  solicitudId: string,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): ResultadoRepo<Conversacion> {
  const s = solicitudEn(e, solicitudId)
  if (!s) return NO_ENCONTRADA
  const acceso = accesoChat(s, actor, ahora, config)
  if (!acceso.ok) return acceso
  const { rol, situacion, puedeEscribir } = acceso.valor
  return {
    ok: true,
    valor: {
      solicitudId,
      rol,
      situacion,
      puedeEscribir,
      participantes: participantes(e, s),
      mensajes: mensajesVisibles(e.mensajes ?? [], s, rol, actor.id),
    },
  }
}

/** Arma y guarda un mensaje. `estado` es null si no se guardó. */
export function enviarMensajeEn(
  e: EstadoDemo,
  solicitudId: string,
  texto: string,
  actor: Actor,
  deps: { ahora: string; config: FixoConfig; id: string },
): { estado: EstadoDemo | null; resultado: ResultadoRepo<MensajeEnviado> } {
  const s = solicitudEn(e, solicitudId)
  if (!s) return { estado: null, resultado: NO_ENCONTRADA }
  const r = prepararMensaje(texto, {
    solicitud: s,
    actor,
    nombreAutor: nombreDeCuenta(e, actor),
    ahora: deps.ahora,
    config: deps.config,
    mensajes: e.mensajes ?? [],
    id: deps.id,
  })
  if (!r.ok) return { estado: null, resultado: r }
  return {
    estado: { ...e, mensajes: [...(e.mensajes ?? []), r.valor.mensaje] },
    resultado: { ok: true, valor: r.valor },
  }
}

/** Marca como leídos los mensajes que ve el actor. null si no había nada por marcar. */
export function marcarLeidosEn(
  e: EstadoDemo,
  solicitudId: string,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): EstadoDemo | null {
  const s = solicitudEn(e, solicitudId)
  if (!s) return null
  const acceso = accesoChat(s, actor, ahora, config)
  if (!acceso.ok) return null
  const r = marcarLeidos(e.mensajes ?? [], s, acceso.valor.rol, actor.id, ahora)
  return r.cambiaron > 0 ? { ...e, mensajes: r.mensajes } : null
}

export function noLeidosEn(e: EstadoDemo, actor: Actor): NoLeidosChat {
  return contarNoLeidos(e.mensajes ?? [], e.solicitudes, actor)
}
