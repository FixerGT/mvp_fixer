import type { FixoConfig } from '../config/fixo.config'
import type { CodigoError, Resultado } from '../solicitud/maquina'
import type { Evaluacion, Solicitud } from '../solicitud/tipos'

/**
 * Calificación del servicio (1–5 estrellas, comentario y etiquetas rápidas) y el promedio de
 * cada persona del personal.
 *
 * Privacidad: el personal ve su promedio, cuántas veces la calificaron y qué etiquetas se
 * repiten; nunca quién puso qué ni los comentarios.
 */

export interface CalificacionProveedor {
  proveedorId: string
  /** Promedio de estrellas con un decimal. null si nadie la ha calificado todavía. */
  promedio: number | null
  /** Cuántas calificaciones recibió. */
  calificaciones: number
  /** Servicios terminados (cerrados) con esta persona. */
  servicios: number
  /** Etiquetas que le pusieron, de la más repetida a la menos. */
  etiquetas: Array<{ etiqueta: string; veces: number }>
}

/**
 * Fuente única del promedio de una persona del personal. Otros módulos (asignación, panel,
 * pantallas del personal) deben usar esta función y no calcular el suyo.
 *
 * @param proveedorId id del `Proveedor`
 * @param solicitudes todas las solicitudes que se conozcan (se filtran aquí)
 */
export function calificacionDe(
  proveedorId: string,
  solicitudes: readonly Solicitud[],
): CalificacionProveedor {
  let suma = 0
  let calificaciones = 0
  let servicios = 0
  const conteo = new Map<string, number>()
  for (const s of solicitudes) {
    if (s.proveedorId !== proveedorId || s.estado !== 'cerrada') continue
    servicios++
    if (!s.evaluacion) continue
    suma += s.evaluacion.estrellas
    calificaciones++
    for (const e of s.evaluacion.etiquetas ?? []) conteo.set(e, (conteo.get(e) ?? 0) + 1)
  }
  return {
    proveedorId,
    promedio: calificaciones ? Math.round((suma / calificaciones) * 10) / 10 : null,
    calificaciones,
    servicios,
    etiquetas: [...conteo.entries()]
      .map(([etiqueta, veces]) => ({ etiqueta, veces }))
      .sort((a, b) => b.veces - a.veces || a.etiqueta.localeCompare(b.etiqueta, 'es')),
  }
}

/** ¿Esta calificación pide que el equipo llame al cliente? */
export function esCalificacionBaja(estrellas: Evaluacion['estrellas'], config: FixoConfig): boolean {
  return estrellas <= config.politicas.calificacion.umbralAviso
}

/** Calificación baja y todavía sin llamada de cierre: el equipo debe llamar. */
export function pideLlamadaPorCalificacion(s: Solicitud, config: FixoConfig): boolean {
  return Boolean(s.evaluacion && esCalificacionBaja(s.evaluacion.estrellas, config) && !s.llamadaCierre)
}

/** Solo etiquetas de la lista configurada, sin repetir. */
export function revisarEtiquetas(etiquetas: readonly string[], config: FixoConfig): Resultado<string[]> {
  const permitidas = config.politicas.calificacion.etiquetas
  const unicas = [...new Set(etiquetas)]
  const ajena = unicas.find((e) => !permitidas.includes(e))
  if (ajena) {
    const codigo: CodigoError = 'ETIQUETA_INVALIDA'
    return { ok: false, error: { codigo, mensaje: `«${ajena}» no es una de las opciones.` } }
  }
  return { ok: true, valor: unicas }
}
