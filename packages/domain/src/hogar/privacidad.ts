import type { Solicitud } from '../solicitud/tipos'
import { inicioDelDiaAnterior, sumarHoras } from '../util/tiempo'
import type { Hogar } from './tipos'

export type Lector = { tipo: 'cliente' | 'agente' | 'admin' | 'proveedor'; id: string }

/** Lo privado de la casa (dirección, referencias, acceso y pin), o null si no le toca verlo. */
export type HogarVisible = Omit<Hogar, 'privado'> & {
  privado: Hogar['privado'] | null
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
 * El pin del mapa (`privado.coordenadas`) sigue la misma regla que la dirección exacta:
 * - el cliente dueño lo ve siempre;
 * - nuestro equipo lo ve (cada vez que lo abre queda en la bitácora: `vio_direccion`);
 * - la persona asignada, solo desde el día anterior al servicio hasta 2 h después de terminar.
 * Antes de eso, la persona asignada ve solo municipio y zona.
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
    return { ...base, verificacion, privado: h.privado }
  }

  if (lector.tipo === 'proveedor' && s && s.hogarId === h.id && proveedorVePrivado(h, s, lector, ahora)) {
    return { ...base, privado: h.privado }
  }

  return base
}

/** true si agente o admin están viendo dirección (para bitácora `vio_direccion`). */
export function requiereBitacoraDireccion(lector: Lector): boolean {
  return lector.tipo === 'agente' || lector.tipo === 'admin'
}
/**
 * La bitácora no guarda el pin de la casa: solo si está fijado o no.
 * Se aplica a `antes` y `despues` al registrar cambios de una casa.
 */
export function sinPinParaBitacora(r: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!r || typeof r.privado !== 'object' || r.privado === null) return r
  const { coordenadas, ...privado } = r.privado as Record<string, unknown>
  return { ...r, privado: { ...privado, pin: coordenadas ? 'fijado' : 'sin pin' } }
}
