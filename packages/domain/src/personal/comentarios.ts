import type { MunicipioId } from '../catalogo/municipios'
import { ocultarContactos } from '../chat/contactos'
import type { Evaluacion, Solicitud } from '../solicitud/tipos'
import { nombrePila } from './reputacion'

/**
 * Últimos comentarios que recibe una persona del personal. El promedio y las etiquetas salen de
 * `calificacionDe` y `reputacionDe`: aquí solo se eligen los comentarios que puede leer.
 *
 * Privacidad: del cliente, como mucho su nombre de pila y el municipio de la casa. Nunca su
 * nombre completo, teléfono, dirección ni el código del servicio. Si el comentario trae un
 * teléfono, correo o enlace, se ve como «•••» (igual que en el chat).
 */
export interface ComentarioVisible {
  estrellas: Evaluacion['estrellas']
  comentario: string
  etiquetas: string[]
  en: string
  /** Nombre de pila del cliente, o null si no se conoce. */
  cliente: string | null
  municipioId: MunicipioId
}

/**
 * @param nombreCliente nombre del cliente por id (se recorta aquí al nombre de pila)
 * @param maximo cuántos comentarios devolver, del más nuevo al más viejo
 */
export function comentariosRecientes(
  proveedorId: string,
  solicitudes: readonly Solicitud[],
  nombreCliente: (clienteId: string) => string | null | undefined,
  maximo: number,
): ComentarioVisible[] {
  return solicitudes
    .filter(
      (s) =>
        s.proveedorId === proveedorId &&
        s.estado === 'cerrada' &&
        s.evaluacion != null &&
        s.evaluacion.comentario.trim() !== '',
    )
    .map((s) => {
      const ev = s.evaluacion!
      const nombre = nombreCliente(s.clienteId)?.trim()
      return {
        estrellas: ev.estrellas,
        comentario: ocultarContactos(ev.comentario.trim()).texto,
        etiquetas: [...(ev.etiquetas ?? [])],
        en: ev.creadaEn,
        cliente: nombre ? nombrePila(nombre) : null,
        municipioId: s.hogarSnapshot.municipioId,
      }
    })
    .sort((a, b) => b.en.localeCompare(a.en))
    .slice(0, Math.max(0, maximo))
}
