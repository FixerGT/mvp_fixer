import { PUNTOS_VERIFICACION, type Actor } from '@fixer/domain'
import type { FixerRepository } from '../repositorio'

/** Aprueba los 7 puntos de verificación de una postulación (para pruebas que necesitan aprobarla). */
export async function aprobarLosSietePuntos(r: FixerRepository, id: string, actor: Actor) {
  for (const punto of PUNTOS_VERIFICACION) {
    await r.decidirVerificacionPersonal(id, punto, { estado: 'aprobado', referenciasConfirmadas: 2 }, actor)
  }
}
