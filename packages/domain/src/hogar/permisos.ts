import type { Actor } from '../solicitud/tipos'
import type { Hogar } from './tipos'

/**
 * Quién puede guardar una casa:
 *  - el cliente, solo las suyas;
 *  - un admin, cualquiera;
 *  - un agente, solo casas nuevas de un cliente que llamó (no edita las que ya existen).
 * La ubicación exacta (coordenadas) la fija el cliente desde su teléfono: el equipo no la pone
 * al agregar una casa, porque sería la ubicación de la oficina y no la de la casa.
 */
export function puedeGuardarHogar(
  actor: Pick<Actor, 'tipo' | 'id'>,
  hogar: Pick<Hogar, 'clienteId' | 'privado'>,
  previo: Pick<Hogar, 'clienteId'> | null,
): { ok: true } | { ok: false; mensaje: string } {
  if (actor.tipo === 'cliente') {
    if (hogar.clienteId !== actor.id || (previo && previo.clienteId !== actor.id)) {
      return { ok: false, mensaje: 'Solo puedes editar tus casas.' }
    }
    return { ok: true }
  }
  if (actor.tipo !== 'admin' && actor.tipo !== 'agente') {
    return { ok: false, mensaje: 'No puedes guardar esta casa.' }
  }
  if (previo) {
    if (previo.clienteId !== hogar.clienteId) return { ok: false, mensaje: 'Esa casa es de otro cliente.' }
    return actor.tipo === 'admin' ? { ok: true } : { ok: false, mensaje: 'Solo un admin puede editar una casa guardada.' }
  }
  if (hogar.privado.coordenadas) {
    return { ok: false, mensaje: 'La ubicación de la casa la fija el cliente desde su teléfono.' }
  }
  return { ok: true }
}
