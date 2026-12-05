import { avisosDeAccion, type AvisoNuevo } from '../avisos/reglas'
import type { TipoAccion } from '../solicitud/esquemas'
import type { Actor, Solicitud } from '../solicitud/tipos'

/**
 * «Reenviar el aviso» desde el panel: vuelve a mandar al cliente el último aviso que corresponde
 * al estado de su servicio (cotización lista, persona asignada o «¿todo bien?»). El texto es el
 * mismo que sale al hacer ese paso (`avisosDeAccion`): sin dirección, montos ni códigos.
 */
const ACCION_DEL_ESTADO: Partial<Record<Solicitud['estado'], TipoAccion>> = {
  cotizada: 'cotizar',
  asignada: 'asignar',
  finalizada: 'registrar_salida',
}

export function puedeReenviarAviso(actor: Pick<Actor, 'tipo'>): boolean {
  return actor.tipo === 'agente' || actor.tipo === 'admin'
}

/** El aviso para el cliente que toca reenviar, o null si en este estado no hay ninguno. */
export function avisoParaReenviar(s: Solicitud, nombrePersonal: string | null): AvisoNuevo | null {
  const accion = ACCION_DEL_ESTADO[s.estado]
  if (!accion) return null
  // Para «asignar», el aviso sale solo si cambió la persona: se compara contra «sin persona».
  const antes: Solicitud = { ...s, proveedorId: null }
  return avisosDeAccion(accion, antes, s, nombrePersonal).find((a) => a.destino.tipo === 'cliente') ?? null
}
