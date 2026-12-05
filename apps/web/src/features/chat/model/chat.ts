import type { Conversacion } from '@fixer/data'
import { formatoFechaHora, type Mensaje } from '@fixer/domain'
import { CHAT } from '../content/textos'

/** ¿Lo escribió quien está mirando? Para el equipo, todo lo del equipo cuenta como propio. */
export function esPropio(m: Mensaje, c: Pick<Conversacion, 'rol'>, actorId: string): boolean {
  if (m.autor.rol !== c.rol) return false
  return c.rol === 'equipo' || m.autor.id === actorId
}

/** Quién lo escribió, como lo lee cada quien. El equipo ve también el rol. */
export function etiquetaAutor(m: Mensaje, c: Pick<Conversacion, 'rol'>, actorId: string): string {
  if (esPropio(m, c, actorId)) return c.rol === 'equipo' ? m.autor.nombre : CHAT.tu
  if (c.rol === 'equipo') {
    if (m.autor.rol === 'cliente') return `${m.autor.nombre} · Cliente`
    if (m.autor.rol === 'personal') return `${m.autor.nombre} · Personal`
  }
  return m.autor.nombre
}

/** Con quién se habla: el cliente le escribe al personal y viceversa. */
export function interlocutor(c: Pick<Conversacion, 'rol' | 'participantes'>): string | null {
  if (c.rol === 'cliente') return c.participantes.personal
  if (c.rol === 'personal') return c.participantes.cliente
  return null
}

/** «Escríbele a Rosa», «Escríbele a Gabriela» o «Mensajes del servicio». */
export function tituloChat(c: Pick<Conversacion, 'rol' | 'participantes'>): string {
  if (c.rol === 'equipo') return CHAT.tituloEquipo
  const nombre = interlocutor(c)
  return nombre ? CHAT.escribele(nombre) : CHAT.tituloSinPersona
}

/** Línea de estado bajo el título. null cuando no hace falta decir nada. */
export function textoEstado(c: Pick<Conversacion, 'rol' | 'situacion'>): string | null {
  const { estado, cierraEn } = c.situacion
  if (estado === 'sin_asignar') return CHAT.sinAsignar
  if (estado === 'cerrado') {
    if (c.rol === 'cliente') return CHAT.cerradoCliente
    if (c.rol === 'personal') return CHAT.cerradoPersonal
    return CHAT.cerradoEquipo
  }
  return cierraEn ? CHAT.abiertaHasta(formatoFechaHora(cierraEn)) : null
}

/** Etiqueta del campo de texto. */
export function etiquetaCampo(c: Pick<Conversacion, 'rol' | 'participantes'>): string {
  if (c.rol === 'equipo') return CHAT.etiquetaCampoEquipo
  const nombre = interlocutor(c)
  return nombre ? CHAT.etiquetaCampo(nombre) : CHAT.boton
}

/** Enter envía; Shift+Enter (o mientras se compone una tilde) hace salto de línea. */
export function enterEnvia(e: { key: string; shiftKey: boolean; isComposing?: boolean }): boolean {
  return e.key === 'Enter' && !e.shiftKey && !e.isComposing
}
