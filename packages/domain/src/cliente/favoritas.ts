import type { FixoConfig } from '../config/fixo.config'
import type { MunicipioId } from '../catalogo/municipios'
import type { Proveedor, Solicitud } from '../solicitud/tipos'

/**
 * Personas favoritas del cliente. Se marca a alguien después de un servicio con esa persona
 * (terminado o cerrado). Al pedir en «Fixer elige», se le ofrece primero a la favorita.
 */
export interface Favorita {
  proveedorId: string
  desde: string
  /** El servicio con el que se ganó la favorita. */
  solicitudId: string
}

const TERMINADOS: readonly Solicitud['estado'][] = ['finalizada', 'cerrada']

export type ResultadoFavorita =
  | { ok: true; valor: Favorita }
  | { ok: false; error: { codigo: 'ESTADO_INVALIDO' | 'LIMITE_FAVORITAS'; mensaje: string } }

/** ¿Puede este cliente marcar a esta persona? Solo después de un servicio con ella. */
export function marcarFavorita(
  clienteId: string,
  proveedorId: string,
  ctx: {
    solicitudes: readonly Solicitud[]
    actuales: readonly Favorita[]
    ahora: string
    config: FixoConfig
  },
): ResultadoFavorita {
  const servicio = ctx.solicitudes
    .filter((s) => s.clienteId === clienteId && s.proveedorId === proveedorId && TERMINADOS.includes(s.estado))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
  if (!servicio) {
    return {
      ok: false,
      error: { codigo: 'ESTADO_INVALIDO', mensaje: 'Puedes marcarla como favorita después de un servicio con ella.' },
    }
  }
  const ya = ctx.actuales.find((f) => f.proveedorId === proveedorId)
  if (ya) return { ok: true, valor: ya }
  if (ctx.actuales.length >= ctx.config.favoritas.maximo) {
    return {
      ok: false,
      error: { codigo: 'LIMITE_FAVORITAS', mensaje: `Puedes tener hasta ${ctx.config.favoritas.maximo} favoritas.` },
    }
  }
  return { ok: true, valor: { proveedorId, desde: ctx.ahora, solicitudId: servicio.id } }
}

export function esFavorita(favoritas: readonly Favorita[], proveedorId: string | null | undefined): boolean {
  return !!proveedorId && favoritas.some((f) => f.proveedorId === proveedorId)
}

/** Favoritas que pueden ir a una casa: activas y que atienden su municipio. */
export function favoritasParaCasa(
  favoritas: readonly Favorita[],
  proveedores: readonly Proveedor[],
  municipioId: MunicipioId,
): Proveedor[] {
  return favoritas
    .map((f) => proveedores.find((p) => p.id === f.proveedorId))
    .filter((p): p is Proveedor => !!p && p.activo && p.municipios.includes(municipioId))
}
