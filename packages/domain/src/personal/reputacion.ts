import type { Proveedor, Solicitud } from '../solicitud/tipos'

/**
 * Lo que el cliente ve de una persona del personal: foto, nombre de pila, calificación y
 * servicios hechos. Nunca su teléfono ni sus zonas completas.
 *
 * La calificación sale de dos fuentes:
 *  - una base por persona (`ReputacionBase`), que hoy viene de la semilla y mañana del historial
 *    que se migre;
 *  - las evaluaciones de las solicitudes cerradas con esa persona. Las alimenta el flujo de
 *    calificar (otro frente): esta función solo las lee.
 */
export interface ReputacionBase {
  /** Suma de estrellas de las calificaciones previas. */
  estrellas: number
  calificaciones: number
  servicios: number
}

export interface Reputacion {
  /** Promedio con un decimal (1 a 5). null si nadie la ha calificado. */
  promedio: number | null
  calificaciones: number
  serviciosHechos: number
}

export interface PerfilPersonal {
  id: string
  nombrePila: string
  foto: string | null
  identidadVerificada: boolean
  reputacion: Reputacion
}

export function nombrePila(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre
}

export function reputacionDe(
  proveedorId: string,
  solicitudes: readonly Solicitud[],
  base?: ReputacionBase | null,
): Reputacion {
  let estrellas = base?.estrellas ?? 0
  let calificaciones = base?.calificaciones ?? 0
  let servicios = base?.servicios ?? 0
  for (const s of solicitudes) {
    if (s.proveedorId !== proveedorId || s.estado !== 'cerrada') continue
    servicios++
    if (s.evaluacion) {
      estrellas += s.evaluacion.estrellas
      calificaciones++
    }
  }
  return {
    promedio: calificaciones > 0 ? Math.round((estrellas / calificaciones) * 10) / 10 : null,
    calificaciones,
    serviciosHechos: servicios,
  }
}

export function perfilPublico(
  p: Proveedor,
  solicitudes: readonly Solicitud[],
  base?: ReputacionBase | null,
): PerfilPersonal {
  return {
    id: p.id,
    nombrePila: nombrePila(p.nombre),
    foto: p.foto,
    identidadVerificada: p.identidadVerificadaEn != null,
    reputacion: reputacionDe(p.id, solicitudes, base),
  }
}

/** "4.8 · 25 servicios" o "Nueva en Fixer". */
export function textoReputacion(r: Reputacion): string {
  const servicios = r.serviciosHechos === 1 ? '1 servicio' : `${r.serviciosHechos} servicios`
  if (r.promedio == null) return r.serviciosHechos > 0 ? servicios : 'Nueva en Fixer'
  return `${r.promedio.toFixed(1)} · ${servicios}`
}
