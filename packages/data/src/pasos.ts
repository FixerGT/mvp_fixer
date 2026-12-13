/**
 * Pasos puros sobre el estado (`EstadoDemo`) para «Fixer elige», «Con ofertas», pedir en 1 toque,
 * el día a día del personal, la operación del equipo y los avisos del cliente. No guardan nada:
 * reciben el estado, llaman a las reglas de `@fixer/domain` y devuelven el estado nuevo con sus
 * eventos. El mock y la API (`apps/api`) usan los mismos, así se comportan igual.
 */
export * as modos from './mock/modos'
export * as pedidoRapido from './mock/pedido-rapido'
export * as personal from './mock/personal'
export * as operacion from './mock/operacion'
export * as autoservicio from './mock/autoservicio'
export type { EstadoDemo } from './mock/mock-repository'
export { REPUTACION_SEMILLA, disponibilidadesSemilla } from './mock/semilla'
export * as bc from './mock/bc'
