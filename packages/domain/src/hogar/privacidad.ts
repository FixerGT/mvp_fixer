import type { Solicitud } from '../solicitud/tipos'
import { inicioDelDiaAnterior, sumarHoras } from '../util/tiempo'
import type { Hogar } from './tipos'

export type Lector = { tipo: 'cliente' | 'agente' | 'admin' | 'proveedor'; id: string }

export type HogarPrivadoVisible = Omit<Hogar['privado'], 'coordenadas'> & {
  coordenadas: null
}

export type HogarVisible = Omit<Hogar, 'privado'> & {
  privado: Hogar['privado'] | HogarPrivadoVisible | null
}

function proveedorVePrivado(h: Hogar, s: Solicitud, lector: Lector, ahora: string): boolean {
  if (s.proveedorId !== lector.id) return false
  if (s.estado === 'asignada' || s.estado === 'en_curso') {
    return ahora >= inicioDelDiaAnterior(s.fecha)
  }
  if (s.estado === 'finalizada' && s.verificacion?.salida) {
    const hasta = sumarHoras(s.verificacion.salida.en, 2)
    return ahora <= hasta
  }
  return false
}

/**
 * Devuelve el hogar visible según quién lee y el contexto del servicio.
 * Las coordenadas nunca salen de esta función (solo el dueño las tiene en el hogar completo).
 */
export function vistaHogar(
  h: Hogar,
  s: Solicitud | null,
  lector: Lector,
  ahora: string,
): HogarVisible {
  const base: HogarVisible = {
    id: h.id,
    clienteId: h.clienteId,
    alias: h.alias,
    tipo: h.tipo,
    habitaciones: h.habitaciones,
    banos: h.banos,
    niveles: h.niveles,
    mascotas: h.mascotas,
    ubicacion: h.ubicacion,
    archivada: h.archivada,
    creadaEn: h.creadaEn,
    actualizadaEn: h.actualizadaEn,
    privado: null,
  }

  // La verificación de la casa la ven el dueño y el equipo; el personal no.
  const verificacion = h.verificacion ?? null

  if (lector.tipo === 'cliente' && lector.id === h.clienteId) {
    return { ...base, verificacion, privado: h.privado }
  }

  if (lector.tipo === 'agente' || lector.tipo === 'admin') {
    const { coordenadas: _, ...sinCoords } = h.privado
    return { ...base, verificacion, privado: { ...sinCoords, coordenadas: null } }
  }

  if (lector.tipo === 'proveedor' && s && proveedorVePrivado(h, s, lector, ahora)) {
    const { coordenadas: _, ...sinCoords } = h.privado
    return { ...base, privado: { ...sinCoords, coordenadas: null } }
  }

  return base
}

/** true si agente o admin están viendo dirección (para bitácora `vio_direccion`). */
export function requiereBitacoraDireccion(lector: Lector): boolean {
  return lector.tipo === 'agente' || lector.tipo === 'admin'
}