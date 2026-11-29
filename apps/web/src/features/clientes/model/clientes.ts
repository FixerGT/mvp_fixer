import type { Cliente, Direccion, Solicitud, VerificacionDireccion } from '@fixer/domain'
// Ruta relativa: las pruebas (Vitest) no resuelven el alias "@/".
import { ETIQUETA_VERIFICACION } from '../../bitacora/model/cambios'

export interface ResumenCliente {
  /** Direcciones que el cliente tiene a la vista (las quitadas no cuentan). */
  direcciones: number
  verificadas: number
  solicitudes: number
}

export function resumenCliente(c: Cliente, solicitudes: readonly Solicitud[]): ResumenCliente {
  const activas = c.direcciones.filter((d) => d.activa)
  return {
    direcciones: activas.length,
    verificadas: activas.filter((d) => d.verificacion).length,
    solicitudes: solicitudes.filter((s) => s.clienteId === c.id).length,
  }
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Busca por nombre (sin importar tildes) o por teléfono (con o sin espacios). */
export function filtrarClientes(clientes: readonly Cliente[], texto: string): Cliente[] {
  const t = texto.trim()
  if (!t) return [...clientes]
  if (/^[\d\s-]+$/.test(t)) {
    const digitos = t.replace(/\D/g, '')
    return clientes.filter((c) => c.telefono.replace(/\D/g, '').includes(digitos))
  }
  const q = sinTildes(t)
  return clientes.filter((c) => sinTildes(c.nombre).includes(q))
}

/** Solicitudes de un cliente: la del servicio más reciente primero. */
export function solicitudesDelCliente(
  solicitudes: readonly Solicitud[],
  clienteId: string,
): Solicitud[] {
  return solicitudes
    .filter((s) => s.clienteId === clienteId)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadaEn.localeCompare(a.creadaEn))
}

/** Las direcciones a la vista primero; las quitadas al final (quedan por historial). */
export function direccionesOrdenadas(c: Cliente): Direccion[] {
  return [...c.direcciones].sort((a, b) => Number(b.activa) - Number(a.activa))
}

/** "Verificada · Por llamada" o "Sin verificar". */
export function textoVerificacion(v: VerificacionDireccion | null): string {
  return v ? `Verificada · ${ETIQUETA_VERIFICACION[v.metodo]}` : 'Sin verificar'
}
