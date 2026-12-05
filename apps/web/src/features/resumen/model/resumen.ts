import {
  ESTADOS,
  nombreMunicipio,
  cotizacionVigente,
  pagoVerificado,
  type Centavos,
  type Estado,
  type Solicitud,
} from '@fixer/domain'

/** Cuántas solicitudes hay en cada estado (los 8, aunque sean cero). */
export function contarPorEstado(solicitudes: readonly Solicitud[]): Record<Estado, number> {
  const conteo = Object.fromEntries(ESTADOS.map((e) => [e, 0])) as Record<Estado, number>
  for (const s of solicitudes) conteo[s.estado]++
  return conteo
}

/**
 * Suma de la cotización vigente de lo que ya tiene el pago verificado.
 * Las canceladas no cuentan: ese dinero no es un ingreso.
 */
export function ingresosVerificados(solicitudes: readonly Solicitud[]): Centavos {
  return solicitudes
    .filter((s) => s.estado !== 'cancelada' && pagoVerificado(s))
    .reduce((suma, s) => suma + (cotizacionVigente(s)?.montoCentavos ?? 0), 0)
}

/** Promedio de estrellas (un decimal) y cuántas evaluaciones lo componen. `null` si no hay. */
export function promedioEstrellas(solicitudes: readonly Solicitud[]): {
  promedio: number | null
  total: number
} {
  const estrellas = solicitudes.flatMap((s) => (s.evaluacion ? [s.evaluacion.estrellas] : []))
  if (estrellas.length === 0) return { promedio: null, total: 0 }
  const promedio = estrellas.reduce((a, b) => a + b, 0) / estrellas.length
  return { promedio: Math.round(promedio * 10) / 10, total: estrellas.length }
}

/** Orden de agenda: por fecha de servicio y, dentro del día, mañana antes que tarde. */
export function porFechaYTurno(a: Solicitud, b: Solicitud): number {
  return (
    a.fecha.localeCompare(b.fecha) ||
    a.turno.localeCompare(b.turno) ||
    a.codigo.localeCompare(b.codigo)
  )
}

/** Los servicios que siguen: asignados o en curso, el más cercano primero. */
export function proximosServicios(solicitudes: readonly Solicitud[], limite = 5): Solicitud[] {
  return solicitudes
    .filter((s) => s.estado === 'asignada' || s.estado === 'en_curso')
    .sort(porFechaYTurno)
    .slice(0, limite)
}

/** Solicitudes que todavía piden algo (todas menos cerradas y canceladas). */
export function contarActivas(solicitudes: readonly Solicitud[]): number {
  return solicitudes.filter((s) => s.estado !== 'cerrada' && s.estado !== 'cancelada').length
}

/** "Mixco, zona 4" o "Fraijanes" (sin zona). */
export function lugarCorto(s: Solicitud): string {
  const mun = s.municipioId !== undefined ? s.municipioId : s.hogarSnapshot.municipioId
  const zona = s.zona !== undefined ? s.zona : s.hogarSnapshot.zona
  return `${nombreMunicipio(mun)}${zona ? `, zona ${zona}` : ''}`
}

/** Primer nombre, para listas donde el espacio es poco: "Rosa Méndez" → "Rosa". */
export function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre
}
