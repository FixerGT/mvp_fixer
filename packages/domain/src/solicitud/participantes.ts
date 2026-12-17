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
  s: Pick<Solicitud, 'clienteId' | 'proveedorId'> & { segundaPersonaId?: string | null },
  lector: Pick<Lector, 'tipo' | 'id'> | Pick<Actor, 'tipo' | 'id'>,
): boolean {
  switch (lector.tipo) {
    case 'agente':
    case 'admin':
      return true
    case 'cliente':
      return s.clienteId === lector.id
    case 'proveedor':
      // «Esencial rápido»: las dos personas del servicio lo ven y trabajan en él.
      return (s.proveedorId != null && s.proveedorId === lector.id) || (s.segundaPersonaId != null && s.segundaPersonaId === lector.id)
    default:
      return false
  }
}

/**
 * Lo que ve quien abre el enlace de seguimiento (`/s/[token]`), con o sin cuenta.
 * El enlace se puede reenviar: no lleva ubicaciones (la llegada marca dónde está la casa),
 * fotos del servicio, notas de la casa, la llamada de cierre ni el reclamo.
 */
/**
 * Quita lo del cobro que solo le toca al cliente y al equipo: el enlace de pago (quien lo tenga
 * puede pagar o ver datos de la reserva), los reembolsos y la referencia de la pasarela. Lo que
 * ve la persona asignada y quien abre el enlace de seguimiento.
 */
export function sinDatosDePago(s: Solicitud): Solicitud {
  if (!s.pago) return s
  return {
    ...s,
    pago: { ...s.pago, enlace: null, referenciaPasarela: null, reembolsos: [] },
    compensacion: s.compensacion ? { ...s.compensacion, montoCentavos: 0 } : s.compensacion,
  }
}

/** La solicitud como la debe ver `actor`: la persona asignada no ve el cobro. */
export function vistaPara(s: Solicitud, actor: Pick<Actor, 'tipo'>): Solicitud {
  return actor.tipo === 'proveedor' ? sinDatosInternos(sinDatosDePago(s)) : s
}

const nombreDePilaDe = (nombre: string) => nombre.trim().split(/\s+/)[0] ?? nombre

/**
 * Lo que no debe salir de Fixer hacia el personal ni hacia quien abra un enlace: los apellidos de
 * las personas en el historial y las notas internas de los intentos de contacto.
 */
function sinDatosInternos(s: Solicitud): Solicitud {
  return {
    ...s,
    historial: (s.historial ?? []).map((h) => ({ ...h, por: { ...h.por, nombre: nombreDePilaDe(h.por.nombre) } })),
    ...(s.contactos ? { contactos: s.contactos.map((c) => ({ ...c, nota: '', por: { ...c.por, nombre: nombreDePilaDe(c.por.nombre) } })) } : {}),
  }
}

export function vistaSeguimientoPorEnlace(s: Solicitud): Solicitud {
  const v = s.verificacion
  return {
    ...sinDatosInternos(sinDatosDePago(s)),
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
