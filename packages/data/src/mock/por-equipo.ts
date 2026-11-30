import {
  completarCuenta,
  crearClientePorEquipo,
  crearSolicitudPorTelefono,
  nuevaSolicitudPorEquipoConCatalogo,
  sinSecretos,
  snapshotDeHogar,
  type Actor,
  type Cliente,
  type CompletarCuentaInput,
  type ClientePorEquipoInput,
  type EventoNuevo,
  type NuevaSolicitudPorEquipoInput,
  type Solicitud,
} from '@fixer/domain'
import type { ResultadoRepo } from '../repositorio'
import type { EstadoDemo } from './mock-repository'

/**
 * Piezas del mock para el equipo que pide a nombre de un cliente que llamó, y para que ese
 * cliente acepte la privacidad al entrar. Funciones puras sobre el estado: las reglas vienen
 * de `@fixer/domain`; la clase solo las conecta y guarda.
 */

export interface PasoPorEquipo<T> {
  /** Estado nuevo sin la bitácora (la clase agrega el evento con su id). null: no hay cambios. */
  estado: Omit<EstadoDemo, 'bitacora'> | null
  evento: EventoNuevo | null
  resultado: ResultadoRepo<T>
}

function sinCambios<T>(resultado: ResultadoRepo<T>): PasoPorEquipo<T> {
  return { estado: null, evento: null, resultado }
}

export function crearClientePorEquipoEn(
  e: EstadoDemo,
  input: ClientePorEquipoInput,
  actor: Actor,
  deps: { ahora: string; id: string },
): PasoPorEquipo<Cliente> {
  const clientes = e.clientes ?? []
  const r = crearClientePorEquipo(input, { actor, ahora: deps.ahora, id: deps.id, clientes })
  if (!r.ok) return sinCambios(r)
  return {
    estado: { ...e, clientes: [...clientes, r.valor.cliente] },
    evento: r.valor.evento,
    resultado: { ok: true, valor: r.valor.cliente },
  }
}

export function crearSolicitudPorEquipoEn(
  e: EstadoDemo,
  input: NuevaSolicitudPorEquipoInput,
  actor: Actor,
  deps: { ahora: string; id: string; token: string },
): PasoPorEquipo<Solicitud> {
  const p = nuevaSolicitudPorEquipoConCatalogo(input, e.servicios)
  if (!p.ok) {
    return sinCambios({ ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: p.mensaje, campos: {} } })
  }
  const cliente = (e.clientes ?? []).find((c) => c.id === p.data.clienteId)
  if (!cliente) {
    return sinCambios({ ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos al cliente.' } })
  }
  const hogar = (e.hogares ?? []).find(
    (h) => h.id === p.data.hogarId && h.clienteId === cliente.id && !h.archivada,
  )
  if (!hogar) {
    return sinCambios({ ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos esa casa.' } })
  }
  const previa = e.idempotencia[p.data.idempotencyKey]
  const existente = previa ? e.solicitudes.find((x) => x.id === previa) : undefined
  if (existente) return sinCambios({ ok: true, valor: sinSecretos(existente) })

  const contador = e.contador + 1
  const r = crearSolicitudPorTelefono(
    p.data,
    { id: deps.id, codigo: `FX-${String(contador).padStart(4, '0')}`, token: deps.token },
    { actor, ahora: deps.ahora, hogarSnapshot: snapshotDeHogar(hogar) },
  )
  if (!r.ok) return sinCambios(r)
  const { solicitud, evento } = r.valor
  return {
    estado: {
      ...e,
      contador,
      solicitudes: [...e.solicitudes, solicitud],
      idempotencia: { ...e.idempotencia, [p.data.idempotencyKey]: solicitud.id },
    },
    evento,
    resultado: { ok: true, valor: sinSecretos(solicitud) },
  }
}

export function completarCuentaClienteEn(
  e: EstadoDemo,
  clienteId: string,
  input: CompletarCuentaInput,
  actor: Actor,
  ahora: string,
): PasoPorEquipo<Cliente> {
  const clientes = e.clientes ?? []
  const cliente = clientes.find((c) => c.id === clienteId)
  if (!cliente) {
    return sinCambios({ ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos tu cuenta.' } })
  }
  const r = completarCuenta(cliente, input, { actor, ahora })
  if (!r.ok) return sinCambios(r)
  if (!r.valor.evento) return sinCambios({ ok: true, valor: r.valor.cliente })
  return {
    estado: { ...e, clientes: clientes.map((c) => (c.id === clienteId ? r.valor.cliente : c)) },
    evento: r.valor.evento,
    resultado: { ok: true, valor: r.valor.cliente },
  }
}
