'use client'

import { FlujoCliente } from './flujo-cliente'

/** `/ingresar`: el cliente que ya tiene cuenta entra con teléfono + código. */
export function VistaIngresar() {
  return <FlujoCliente modo="ingresar" />
}
