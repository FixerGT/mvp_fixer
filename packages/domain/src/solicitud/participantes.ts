import type { Lector } from '../hogar/privacidad'
import type { Actor, Solicitud } from './tipos'

/**
 * Quién puede ver y actuar sobre una solicitud, por identidad (no solo por rol).
 * `puede()` revisa el rol de cada acción; esto revisa que sea *su* solicitud:
 *  - el cliente dueño;
 *  - la persona asignada;
 *  - nuestro equipo (agente o admin).
 * El servidor lo aplica en cada lectura y antes de `aplicar()`.
 */
export function participaEnSolicitud(
  s: Pick<Solicitud, 'clienteId' | 'proveedorId'>,
  lector: Pick<Lector, 'tipo' | 'id'> | Pick<Actor, 'tipo' | 'id'>,
): boolean {
  switch (lector.tipo) {
    case 'agente':
    case 'admin':
      return true
    case 'cliente':
      return s.clienteId === lector.id
    case 'proveedor':
      return s.proveedorId != null && s.proveedorId === lector.id
    default:
      return false
  }
}

/**
 * Lo que ve quien abre el enlace de seguimiento (`/s/[token]`), con o sin cuenta.
 * El enlace se puede reenviar: no lleva ubicaciones (la llegada marca dónde está la casa),
 * fotos del servicio, notas de la casa, la llamada de cierre ni el reclamo.
 */
export function vistaSeguimientoPorEnlace(s: Solicitud): Solicitud {
  const v = s.verificacion
  return {
    ...s,
    notas: '',
    llamadaCierre: null,
    disputa: null,
    verificacion: {
      ...v,
      llegada: v.llegada ? { ...v.llegada, ubicacion: null, fotoFachada: null } : null,
      salida: v.salida ? { ...v.salida, ubicacion: null } : null,
      fotos: [],
    },
  }
}
