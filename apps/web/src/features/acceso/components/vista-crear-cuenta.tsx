'use client'

import { FlujoCliente } from './flujo-cliente'

/** `/crear-cuenta`: el cliente nuevo verifica su teléfono y da su nombre y su primera casa. */
export function VistaCrearCuenta() {
  return <FlujoCliente modo="crear" />
}
