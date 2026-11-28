import type { ErrorRepo } from '@fixer/data'

/** Mensaje claro para el equipo a partir de un error del repositorio o de una regla. */
export function mensajeError(e: ErrorRepo): string {
  if (e.codigo === 'DATOS_INVALIDOS') {
    const primero = Object.values(e.campos)[0]
    return primero ?? e.mensaje
  }
  return e.mensaje
}
