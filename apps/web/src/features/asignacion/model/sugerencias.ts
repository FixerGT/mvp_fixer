import type { SugerenciaVisible } from '@fixer/data'
import { sugerirPersonas, type Proveedor, type Solicitud } from '@fixer/domain'

/**
 * Respaldo mientras el servidor no tenga `sugerenciasAsignacion` (modo http): el mismo cálculo del
 * dominio con lo que la pantalla ya leyó, sin calificaciones previas ni disponibilidad guardada.
 */
export function sugerenciasLocales(
  s: Solicitud,
  proveedores: readonly Proveedor[],
  solicitudes: readonly Solicitud[],
): SugerenciaVisible[] {
  return sugerirPersonas(s, { proveedores, solicitudes }).map((x) => ({
    proveedorId: x.proveedor.id,
    nombre: x.proveedor.nombre,
    foto: x.proveedor.foto,
    reputacion: x.reputacion,
    favorita: x.favorita,
    apta: x.apta,
    puntaje: x.puntaje,
    cargaDelDia: x.cargaDelDia,
    motivos: x.motivos,
  }))
}

/** "98 pts" o "1 pt". */
export function textoPuntaje(puntaje: number): string {
  const n = Number.isInteger(puntaje) ? String(puntaje) : puntaje.toFixed(1)
  return Math.abs(puntaje) === 1 ? `${n} pt` : `${n} pts`
}
