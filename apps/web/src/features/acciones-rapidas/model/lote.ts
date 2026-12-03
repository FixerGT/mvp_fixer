/** Resultado de una acción hecha sobre varias solicitudes a la vez. */
export interface ResultadoLote {
  codigo: string
  ok: boolean
  /** Con éxito, el nombre de la persona asignada; si falló, el motivo de la regla. */
  detalle: string
}

export type AccionLote = 'asignar' | 'pago'

const HECHO: Record<AccionLote, (n: number) => string> = {
  asignar: (n) => (n === 1 ? 'Asignaste 1 solicitud.' : `Asignaste ${n} solicitudes.`),
  pago: (n) => (n === 1 ? 'Verificaste 1 pago.' : `Verificaste ${n} pagos.`),
}

const PENDIENTE: Record<AccionLote, string> = {
  asignar: 'Sin asignar',
  pago: 'Sin verificar',
}

/** Un aviso corto: cuántas salieron y, de las que no, el código y el motivo. */
export function resumenLote(accion: AccionLote, resultados: readonly ResultadoLote[]): { tipo: 'ok' | 'error'; texto: string } {
  const bien = resultados.filter((r) => r.ok).length
  const mal = resultados.filter((r) => !r.ok)
  if (mal.length === 0) return { tipo: 'ok', texto: HECHO[accion](bien) }
  const motivos = mal.map((r) => `${r.codigo} (${r.detalle.replace(/\.$/, '')})`).join(', ')
  const inicio = bien > 0 ? `${HECHO[accion](bien)} ` : ''
  return { tipo: 'error', texto: `${inicio}${PENDIENTE[accion]}: ${motivos}.` }
}
