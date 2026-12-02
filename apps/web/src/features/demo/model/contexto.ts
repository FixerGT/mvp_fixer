import type { FixerRepository } from '@fixer/data'
import type { Solicitud } from '@fixer/domain'
import type { ContextoGuion } from './guion'
import { PERSONAS_DEMO } from './personas'

/** ¿Gabriela ya tiene cuenta? Sin pedir código: se busca por su teléfono. */
export async function idDeGabriela(repo: FixerRepository): Promise<string | null> {
  const tel = PERSONAS_DEMO.gabriela.telefono
  const clientes = await repo.buscarClientes(tel)
  return clientes.find((c) => c.telefono === tel)?.id ?? null
}

async function masReciente(
  repo: FixerRepository,
  cumple: (s: Solicitud) => boolean,
): Promise<Solicitud | null> {
  const id = await idDeGabriela(repo)
  if (!id) return null
  const suyas = await repo.listarSolicitudesDeCliente(id)
  return (
    suyas
      .filter((s) => s.estado !== 'cancelada' && cumple(s))
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))[0] ?? null
  )
}

/**
 * La limpieza más reciente de Gabriela que no se canceló: la del recorrido. La que publica
 * «Con ofertas» (escenas del final) no cuenta: va aparte.
 */
export function servicioDelRecorrido(repo: FixerRepository): Promise<Solicitud | null> {
  return masReciente(repo, (s) => !s.publicacion)
}

/** La limpieza que Gabriela publicó «Con ofertas». */
export function ofertasDelRecorrido(repo: FixerRepository): Promise<Solicitud | null> {
  return masReciente(repo, (s) => !!s.publicacion)
}

export interface EstadoRecorrido extends ContextoGuion {
  gabrielaConCuenta: boolean
}

/** Lo que el recorrido necesita saber de los datos de prueba para armar las rutas. */
export async function estadoRecorrido(repo: FixerRepository): Promise<EstadoRecorrido> {
  const id = await idDeGabriela(repo)
  if (!id) return { servicio: null, casa: null, ofertas: null, gabrielaConCuenta: false }
  const [servicio, casas, ofertas] = await Promise.all([
    servicioDelRecorrido(repo),
    repo.listarHogares(id),
    ofertasDelRecorrido(repo),
  ])
  return {
    servicio: servicio ? { id: servicio.id, token: servicio.token } : null,
    casa: casas[0] ? { id: casas[0].id } : null,
    ofertas: ofertas ? { id: ofertas.id } : null,
    gabrielaConCuenta: true,
  }
}
