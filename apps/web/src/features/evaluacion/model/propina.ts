import { aCentavos, revisarPropina, type FixoConfig, type MetodoPago } from '@fixer/domain'
import { PROPINA } from '../content/textos'

/** Lo que eligió el cliente: `sin` = sin propina; `otro` = escribe el monto. */
export interface EleccionPropina {
  opcion: 'sin' | 'otro' | number
  otroMonto: string
  metodo: MetodoPago
}

export const PROPINA_INICIAL = (config: FixoConfig): EleccionPropina => ({
  opcion: 'sin',
  otroMonto: '',
  metodo: config.politicas.propina.metodos[0] ?? 'efectivo',
})

/** La propina en centavos y su método, null si no deja, o un error para mostrar. */
export function leerPropina(
  e: EleccionPropina,
  config: FixoConfig,
): { ok: true; valor: { montoCentavos: number; metodo: MetodoPago } | null } | { ok: false; mensaje: string } {
  if (e.opcion === 'sin') return { ok: true, valor: null }
  let monto: number
  if (e.opcion === 'otro') {
    const n = Number(e.otroMonto.replace(/[Qq\s,]/g, ''))
    if (!e.otroMonto.trim() || !Number.isFinite(n)) return { ok: false, mensaje: PROPINA.escribeMonto }
    monto = aCentavos(n)
  } else {
    monto = e.opcion
  }
  const r = revisarPropina(monto, e.metodo, config)
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje }
  return { ok: true, valor: { montoCentavos: monto, metodo: e.metodo } }
}
