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

/** La limpieza más reciente de Gabriela que no se canceló: la del recorrido. */
export async function servicioDelRecorrido(repo: FixerRepository): Promise<Solicitud | null> {
  const id = await idDeGabriela(repo)
  if (!id) return null
  const suyas = await repo.listarSolicitudesDeCliente(id)
  return (
    suyas
      .filter((s) => s.estado !== 'cancelada')
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))[0] ?? null
  )
}

export interface EstadoRecorrido extends ContextoGuion {
  gabrielaConCuenta: boolean
}

/** Lo que el recorrido necesita saber de los datos de prueba para armar las rutas. */
export async function estadoRecorrido(repo: FixerRepository): Promise<EstadoRecorrido> {
  const id = await idDeGabriela(repo)
  if (!id) return { servicio: null, casa: null, gabrielaConCuenta: false }
  const [servicio, casas] = await Promise.all([servicioDelRecorrido(repo), repo.listarHogares(id)])
  return {
    servicio: servicio ? { id: servicio.id, token: servicio.token } : null,
    casa: casas[0] ? { id: casas[0].id } : null,
    gabrielaConCuenta: true,
  }
}
