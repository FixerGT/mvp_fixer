import type { RangoFechas, SugerenciaVisible } from '@fixer/data'
import { operacion } from '@fixer/data/pasos'
import type {
  Actor,
  AvisoEnBandeja,
  CalendarioDespacho,
  FichaCliente,
  FiltroReporte,
  ReporteOperacion,
} from '@fixer/domain'
import { eq } from 'drizzle-orm'
import { avisos } from '../db/esquema'
import { falla, registrarEvento, type Dependencias, type Resultado } from './base'
import { avisoDeFila } from './avisos'
import { cargarEstado, leerConEstado } from './estado'
import { alDia } from './solicitudes'

/**
 * Operación del equipo: asignación sugerida, calendario de despacho, ficha del cliente, reportes
 * y reenviar avisos. Solo nuestro equipo (lo decide el paso del dominio). Los cálculos son de
 * `@fixer/domain`; la ficha no trae la dirección exacta.
 */

export const sugerencias = (
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<Resultado<SugerenciaVisible[]>> =>
  leerConEstado(deps, alDia, (e) => operacion.sugerenciasEn(e, solicitudId, actor, deps.fixo))

export const calendario = (
  deps: Dependencias,
  actor: Actor,
  rango: RangoFechas,
): Promise<Resultado<CalendarioDespacho>> =>
  leerConEstado(deps, alDia, (e) => operacion.calendarioEn(e, rango, actor, deps.fixo))

export const ficha = (
  deps: Dependencias,
  actor: Actor,
  clienteId: string,
): Promise<Resultado<FichaCliente>> =>
  leerConEstado(deps, alDia, (e) => operacion.fichaClienteEn(e, clienteId, actor))

export const reporte = (
  deps: Dependencias,
  actor: Actor,
  filtro: FiltroReporte,
): Promise<Resultado<ReporteOperacion>> =>
  leerConEstado(deps, alDia, (e) => operacion.reporteEn(e, filtro, actor))

/** Vuelve a mandar el aviso del estado actual. Queda en la bandeja y en la bitácora (sin texto). */
export async function reenviarAviso(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<Resultado<AvisoEnBandeja>> {
  await alDia(deps)
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const e = await cargarEstado(tx)
    const r = operacion.reenviarAvisoEn(e, solicitudId, actor, ahora)
    if (!r.ok) return r
    const id = deps.generarId()
    await deps.notificador.enviar(tx, [r.aviso], { ahora, generarId: () => id })
    await registrarEvento(tx, deps.generarId(), r.evento)
    const [fila] = await tx.select().from(avisos).where(eq(avisos.id, id))
    if (!fila) return falla('ERROR_SERVIDOR', 'No pudimos reenviar el aviso.')
    return { ok: true as const, valor: avisoDeFila(fila) }
  })
}
