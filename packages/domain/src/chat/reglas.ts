import type { FixoConfig } from '../config/fixo.config'
import type { EventoNuevo } from '../solicitud/maquina'
import type { Actor, Solicitud, TipoActor } from '../solicitud/tipos'
import { sumarHoras } from '../util/tiempo'
import { ocultarContactos } from './contactos'
import {
  NOMBRE_EQUIPO_CHAT,
  type ErrorChat,
  type LecturaMensaje,
  type Mensaje,
  type RegistroChat,
  type RolChat,
  type SituacionChat,
} from './tipos'

/**
 * Reglas del chat dentro de Fixer.
 *
 * - Participan el cliente dueño de la solicitud y la persona asignada. El equipo lee siempre y
 *   escribe como «Equipo Fixer» para mediar.
 * - Se abre al asignar y se cierra `chat.horasTrasServicio` después de terminar (o al cancelar).
 *   Cerrado = solo lectura.
 * - Si se reasigna, la persona anterior pierde el acceso.
 * - Texto de 1 a `chat.maxCaracteres`, sin adjuntos. Teléfonos, correos y enlaces se ocultan.
 * - Máximo `chat.mensajesPorMinuto` por persona.
 * - Los mensajes no van a la bitácora; solo «se abrió / se cerró el chat».
 */

export type ResultadoChat<T> = { ok: true; valor: T } | { ok: false; error: ErrorChat }

const fallo = (codigo: ErrorChat['codigo'], mensaje: string): { ok: false; error: ErrorChat } => ({
  ok: false,
  error: { codigo, mensaje },
})

const SISTEMA: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }

/** Rol en el chat según el tipo de cuenta. El sistema no participa. */
export function rolChat(tipo: TipoActor): RolChat | null {
  if (tipo === 'cliente') return 'cliente'
  if (tipo === 'proveedor') return 'personal'
  if (tipo === 'agente' || tipo === 'admin') return 'equipo'
  return null
}

/** «Rosa Méndez» → «Rosa». En el chat solo se muestra el nombre de pila. */
export function nombreEnChat(nombreCompleto: string): string {
  return nombreCompleto.trim().split(/\s+/)[0] ?? ''
}

/** Cuándo terminó el servicio: la salida del personal o, si no la hubo, el reclamo o el cierre. */
function finDelServicio(s: Solicitud): string | null {
  if (s.verificacion.salida) return s.verificacion.salida.en
  if (s.disputa) return s.disputa.en
  if (s.estado === 'cerrada') {
    return [...s.historial].reverse().find((h) => h.estado === 'cerrada')?.en ?? null
  }
  return null
}

/** Si el chat está sin asignar, abierto o cerrado en este momento. */
export function situacionChat(s: Solicitud, ahora: string, config: FixoConfig): SituacionChat {
  const abiertoEn = s.historial.find((h) => h.estado === 'asignada')?.en ?? null

  if (s.estado === 'cancelada') {
    return { estado: 'cerrado', abiertoEn, cierraEn: s.cancelacion?.en ?? null }
  }
  if (!s.proveedorId || !abiertoEn) {
    return { estado: 'sin_asignar', abiertoEn: null, cierraEn: null }
  }
  // Con un reclamo sin resolver, el equipo media por aquí.
  if (s.estado === 'en_disputa' && config.chat.abiertoDuranteReclamo) {
    return { estado: 'abierto', abiertoEn, cierraEn: null }
  }
  const fin = finDelServicio(s)
  if (!fin) return { estado: 'abierto', abiertoEn, cierraEn: null }

  let cierraEn = sumarHoras(fin, config.chat.horasTrasServicio)
  // Si el reclamo se resolvió después del plazo, el chat se cierra al resolverlo.
  const resuelto = s.disputa?.resolucion?.en
  if (config.chat.abiertoDuranteReclamo && resuelto && resuelto > cierraEn) cierraEn = resuelto

  return { estado: ahora <= cierraEn ? 'abierto' : 'cerrado', abiertoEn, cierraEn }
}

export interface AccesoChat {
  rol: RolChat
  situacion: SituacionChat
  puedeEscribir: boolean
}

/**
 * ¿Puede este actor ver el chat de esta solicitud? Y si puede, ¿puede escribir?
 * El cliente dueño y el equipo lo ven siempre; el personal, solo mientras esté asignado.
 */
export function accesoChat(
  s: Solicitud,
  actor: Pick<Actor, 'tipo' | 'id'>,
  ahora: string,
  config: FixoConfig,
): ResultadoChat<AccesoChat> {
  const rol = rolChat(actor.tipo)
  if (!rol) return fallo('SIN_PERMISO', 'No tienes acceso a esta conversación.')
  if (rol === 'cliente' && s.clienteId !== actor.id) {
    return fallo('SIN_PERMISO', 'No tienes acceso a esta conversación.')
  }
  if (rol === 'personal' && s.proveedorId !== actor.id) {
    return fallo('SIN_PERMISO', 'Ya no estás asignada a este servicio.')
  }
  const situacion = situacionChat(s, ahora, config)
  return { ok: true, valor: { rol, situacion, puedeEscribir: situacion.estado === 'abierto' } }
}

/**
 * Mensajes que ve cada quien. El personal solo ve la conversación de su asignación:
 * lo que se escribió con la persona anterior no le llega.
 */
export function mensajesVisibles(
  mensajes: readonly Mensaje[],
  s: Pick<Solicitud, 'id'>,
  rol: RolChat,
  actorId: string,
): Mensaje[] {
  return mensajes
    .filter((m) => m.solicitudId === s.id && (rol !== 'personal' || m.proveedorId === actorId))
    .sort((a, b) => a.enviadoEn.localeCompare(b.enviadoEn))
}

/** ¿Ya lo leyó? Para el equipo basta con que lo haya leído cualquiera del equipo. */
export function yaLeido(m: Mensaje, rol: RolChat, actorId: string): boolean {
  return m.leidoPor.some((l) => l.rol === rol && (rol === 'equipo' || l.id === actorId))
}

/** ¿Escribió demasiados mensajes en el último minuto? */
export function excedeFrecuencia(
  mensajes: readonly Mensaje[],
  autor: { rol: RolChat; id: string },
  ahora: string,
  config: FixoConfig,
): boolean {
  const desde = new Date(new Date(ahora).getTime() - 60_000).toISOString()
  const recientes = mensajes.filter(
    (m) => m.autor.rol === autor.rol && m.autor.id === autor.id && m.enviadoEn > desde,
  ).length
  return recientes >= config.chat.mensajesPorMinuto
}

export interface ContextoMensaje {
  solicitud: Solicitud
  actor: Pick<Actor, 'tipo' | 'id'>
  /** Nombre completo de la cuenta; en el chat se guarda solo el de pila. */
  nombreAutor: string
  ahora: string
  config: FixoConfig
  /** Todos los mensajes guardados (para el límite por minuto). */
  mensajes: readonly Mensaje[]
  id: string
}

/**
 * Valida y arma un mensaje nuevo: acceso, chat abierto, largo, límite por minuto y
 * ocultamiento de contactos. No guarda nada: eso lo hace el repositorio.
 */
export function prepararMensaje(
  texto: string,
  ctx: ContextoMensaje,
): ResultadoChat<{ mensaje: Mensaje; ocultado: boolean }> {
  const { solicitud: s, actor, ahora, config } = ctx
  const acceso = accesoChat(s, actor, ahora, config)
  if (!acceso.ok) return acceso
  const { rol, situacion } = acceso.valor
  if (situacion.estado === 'sin_asignar') {
    return fallo('CHAT_SIN_ASIGNAR', 'Podrás escribir cuando asignemos a alguien.')
  }
  if (situacion.estado === 'cerrado') {
    return fallo('CHAT_CERRADO', 'La conversación se cerró.')
  }

  const limpio = texto.trim()
  if (!limpio) return fallo('MENSAJE_VACIO', 'Escribe un mensaje.')
  if (limpio.length > config.chat.maxCaracteres) {
    return fallo('MENSAJE_LARGO', `Escribe hasta ${config.chat.maxCaracteres} caracteres.`)
  }
  if (excedeFrecuencia(ctx.mensajes, { rol, id: actor.id }, ahora, config)) {
    return fallo('DEMASIADOS_MENSAJES', 'Vas muy rápido. Espera un momento y vuelve a enviar.')
  }

  const revisado = ocultarContactos(limpio)
  const lectura: LecturaMensaje = { rol, id: actor.id, en: ahora }
  return {
    ok: true,
    valor: {
      ocultado: revisado.ocultado,
      mensaje: {
        id: ctx.id,
        solicitudId: s.id,
        proveedorId: s.proveedorId!,
        autor: {
          rol,
          id: actor.id,
          nombre: rol === 'equipo' ? NOMBRE_EQUIPO_CHAT : nombreEnChat(ctx.nombreAutor),
        },
        texto: revisado.texto,
        ocultado: revisado.ocultado,
        enviadoEn: ahora,
        leidoPor: [lectura],
      },
    },
  }
}

/**
 * Marca como leídos los mensajes que este actor ve en la solicitud.
 * Devuelve la lista completa (con los cambios) y cuántos cambiaron.
 */
export function marcarLeidos(
  mensajes: readonly Mensaje[],
  s: Pick<Solicitud, 'id'>,
  rol: RolChat,
  actorId: string,
  ahora: string,
): { mensajes: Mensaje[]; cambiaron: number } {
  const visibles = new Set(mensajesVisibles(mensajes, s, rol, actorId).map((m) => m.id))
  let cambiaron = 0
  const nuevos = mensajes.map((m) => {
    if (!visibles.has(m.id) || yaLeido(m, rol, actorId)) return m
    cambiaron++
    return { ...m, leidoPor: [...m.leidoPor, { rol, id: actorId, en: ahora }] }
  })
  return { mensajes: nuevos, cambiaron }
}

export interface NoLeidosChat {
  total: number
  /** Solo las solicitudes con mensajes sin leer. */
  porSolicitud: Record<string, number>
}

/**
 * Mensajes sin leer de un actor en todas sus solicitudes. El personal solo cuenta los servicios
 * que tiene asignados ahora; el cliente, los suyos; el equipo, todos.
 */
export function contarNoLeidos(
  mensajes: readonly Mensaje[],
  solicitudes: readonly Solicitud[],
  actor: Pick<Actor, 'tipo' | 'id'>,
): NoLeidosChat {
  const rol = rolChat(actor.tipo)
  const resultado: NoLeidosChat = { total: 0, porSolicitud: {} }
  if (!rol) return resultado
  const propias = solicitudes.filter((s) =>
    rol === 'cliente' ? s.clienteId === actor.id : rol === 'personal' ? s.proveedorId === actor.id : true,
  )
  for (const s of propias) {
    const n = mensajesVisibles(mensajes, s, rol, actor.id).filter(
      (m) => !yaLeido(m, rol, actor.id),
    ).length
    if (n > 0) {
      resultado.porSolicitud[s.id] = n
      resultado.total += n
    }
  }
  return resultado
}

/**
 * Compara lo que el repositorio registró del chat con la situación actual y devuelve los eventos
 * de bitácora que faltan: «se abrió», «cambió la persona» y «se cerró». Nunca lleva mensajes.
 */
export function sincronizarChat(
  s: Solicitud,
  registro: RegistroChat | undefined,
  ahora: string,
  config: FixoConfig,
): { registro: RegistroChat; eventos: EventoNuevo[] } {
  const situacion = situacionChat(s, ahora, config)
  const previo: RegistroChat = registro ?? { estado: 'sin_asignar', proveedorId: null }
  const actual: RegistroChat = { estado: situacion.estado, proveedorId: s.proveedorId }
  const eventos: EventoNuevo[] = []
  const evento = (
    accion: string,
    en: string,
    antes: Record<string, unknown> | null,
    despues: Record<string, unknown> | null,
  ): EventoNuevo => ({ en, actor: SISTEMA, accion, entidad: 'solicitud', entidadId: s.id, antes, despues })

  const seAbrio = previo.estado !== 'abierto' && (situacion.estado === 'abierto' || previo.estado === 'sin_asignar')
  if (seAbrio && situacion.abiertoEn) {
    // Si se abre otra vez (p. ej. por un reclamo), cuenta desde ahora.
    const en = previo.estado === 'cerrado' ? ahora : situacion.abiertoEn
    eventos.push(evento('chat_abierto', en, null, { chat: 'abierto' }))
  } else if (
    previo.estado === 'abierto' &&
    previo.proveedorId &&
    s.proveedorId &&
    previo.proveedorId !== s.proveedorId
  ) {
    eventos.push(
      evento('chat_reasignado', ahora, { proveedorId: previo.proveedorId }, { proveedorId: s.proveedorId }),
    )
  }

  const yaAbierto = previo.estado === 'abierto' || eventos.some((e) => e.accion === 'chat_abierto')
  if (situacion.estado === 'cerrado' && yaAbierto) {
    const motivo = s.estado === 'cancelada' ? 'cancelada' : 'plazo'
    eventos.push(evento('chat_cerrado', situacion.cierraEn ?? ahora, { chat: 'abierto' }, { chat: 'cerrado', motivo }))
  }

  return { registro: actual, eventos }
}

/**
 * ¿Ya se pueden borrar los mensajes? Cuando pasan `chat.retencionDias` desde que se cerró
 * el chat y no hay un reclamo sin resolver.
 */
export function mensajesVencidos(s: Solicitud, ahora: string, config: FixoConfig): boolean {
  if (s.estado === 'en_disputa') return false
  const situacion = situacionChat(s, ahora, config)
  if (situacion.estado !== 'cerrado' || !situacion.cierraEn) return false
  return ahora > sumarHoras(situacion.cierraEn, config.chat.retencionDias * 24)
}
