/**
 * Verificación del personal en 7 puntos. Una persona solo queda activa cuando los 7 están
 * aprobados (y con 2 referencias como mínimo). Los archivos de antecedentes son privados y se
 * borran a los 30 días, igual que el DPI.
 */

export const PUNTOS_VERIFICACION = [
  'dpi',
  'antecedentes_penales',
  'antecedentes_policiacos',
  'referencias',
  'prueba_practica',
  'contrato_civil',
  'gafete',
] as const
export type PuntoVerificacion = (typeof PUNTOS_VERIFICACION)[number]

export const ETIQUETA_PUNTO: Record<PuntoVerificacion, string> = {
  dpi: 'DPI',
  antecedentes_penales: 'Antecedentes penales',
  antecedentes_policiacos: 'Antecedentes policíacos',
  referencias: 'Referencias',
  prueba_practica: 'Prueba práctica',
  contrato_civil: 'Contrato civil',
  gafete: 'Gafete Fixer',
}

export type EstadoPunto = 'pendiente' | 'aprobado' | 'rechazado'

export interface RegistroPunto {
  estado: EstadoPunto
  en: string | null
  porUsuarioId: string | null
  archivoId: string | null
  nota: string
  /** Solo en `referencias`: cuántas se confirmaron. */
  referenciasConfirmadas?: number
}

export type VerificacionPersonal = Record<PuntoVerificacion, RegistroPunto>

export const REFERENCIAS_MINIMAS = 2

export function verificacionPersonalVacia(): VerificacionPersonal {
  const v = {} as VerificacionPersonal
  for (const p of PUNTOS_VERIFICACION) v[p] = { estado: 'pendiente', en: null, porUsuarioId: null, archivoId: null, nota: '' }
  return v
}

export type ResultadoPunto = { ok: true; verificacion: VerificacionPersonal } | { ok: false; mensaje: string }

/** Anota la decisión sobre un punto. Rechazar pide una nota; aprobar referencias pide las 2 confirmadas. */
export function decidirPunto(
  v: VerificacionPersonal,
  punto: PuntoVerificacion,
  d: { estado: 'aprobado' | 'rechazado'; porUsuarioId: string; ahora: string; archivoId?: string | null; nota?: string; referenciasConfirmadas?: number },
): ResultadoPunto {
  const nota = (d.nota ?? '').trim()
  if (d.estado === 'rechazado' && nota.length < 3) return { ok: false, mensaje: 'Explica por qué se rechaza.' }
  if (punto === 'referencias' && d.estado === 'aprobado' && (d.referenciasConfirmadas ?? 0) < REFERENCIAS_MINIMAS)
    return { ok: false, mensaje: `Confirma al menos ${REFERENCIAS_MINIMAS} referencias.` }
  const previo = v[punto]
  return {
    ok: true,
    verificacion: {
      ...v,
      [punto]: {
        ...previo,
        estado: d.estado,
        en: d.ahora,
        porUsuarioId: d.porUsuarioId,
        archivoId: d.archivoId ?? previo.archivoId,
        nota,
        ...(punto === 'referencias' ? { referenciasConfirmadas: d.referenciasConfirmadas ?? previo.referenciasConfirmadas ?? 0 } : {}),
      },
    },
  }
}

/** Puntos que todavía no están aprobados. */
export function puntosFaltantes(v: VerificacionPersonal): PuntoVerificacion[] {
  return PUNTOS_VERIFICACION.filter((p) => v[p].estado !== 'aprobado')
}

export function verificacionCompleta(v: VerificacionPersonal): boolean {
  return puntosFaltantes(v).length === 0 && (v.referencias.referenciasConfirmadas ?? 0) >= REFERENCIAS_MINIMAS
}

/** Resumen para el panel: «5 de 7 puntos». */
export function avanceVerificacion(v: VerificacionPersonal): { aprobados: number; total: number; rechazados: PuntoVerificacion[] } {
  return {
    aprobados: PUNTOS_VERIFICACION.filter((p) => v[p].estado === 'aprobado').length,
    total: PUNTOS_VERIFICACION.length,
    rechazados: PUNTOS_VERIFICACION.filter((p) => v[p].estado === 'rechazado'),
  }
}

/** Checklist con los 7 puntos aprobados: para datos de ejemplo y pruebas. */
export function verificacionAprobada(porUsuarioId: string, ahora: string): VerificacionPersonal {
  const v = verificacionPersonalVacia()
  for (const p of PUNTOS_VERIFICACION) {
    v[p] = { ...v[p], estado: 'aprobado', en: ahora, porUsuarioId, ...(p === 'referencias' ? { referenciasConfirmadas: REFERENCIAS_MINIMAS } : {}) }
  }
  return v
}
