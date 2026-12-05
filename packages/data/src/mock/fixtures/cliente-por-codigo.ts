import type { Cliente, NuevoHogarInput } from '@fixer/domain'
import type { FixerRepository, ResultadoRepo } from '../../repositorio'

/**
 * Solo para pruebas: crea un cliente por el camino real (teléfono → código → alta).
 * Usa el `codigoDemo` que devuelve el mock.
 */
export async function crearClientePorCodigo(
  r: FixerRepository,
  datos: { nombre: string; telefono: string; primerHogar: NuevoHogarInput },
): Promise<ResultadoRepo<Cliente>> {
  const pedido = await r.solicitarCodigo({ tipo: 'cliente', telefono: datos.telefono })
  if (!pedido.ok) return pedido
  const verificado = await r.verificarCodigo({
    tipo: 'cliente',
    telefono: datos.telefono,
    codigo: pedido.valor.codigoDemo ?? '',
  })
  if (!verificado.ok) return verificado
  if (verificado.valor.resultado !== 'alta') throw new Error('El teléfono ya tenía cuenta')
  const alta = await r.crearCuentaCliente({
    permisoAlta: verificado.valor.permisoAlta,
    nombre: datos.nombre,
    primerHogar: datos.primerHogar,
  })
  return alta.ok ? { ok: true, valor: alta.valor.cliente } : alta
}
