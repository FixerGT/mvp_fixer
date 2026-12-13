/**
 * Puerto de la pasarela de tarjeta. Hoy solo existe el adaptador `manual`: el equipo genera el
 * enlace en el portal del banco, lo pega en la solicitud (`registrar_enlace_pago`) y marca el
 * pago con su referencia (`registrar_pago`). Cuando Edgar elija pasarela se agrega otro adaptador
 * que cumpla esta interfaz; el dominio y las pantallas no cambian.
 */
export interface EventoPago {
  tipo: 'pagado' | 'fallido' | 'reembolsado'
  referencia: string
  solicitudCodigo: string | null
  montoCentavos: number | null
}

export type EnlaceCreado = { url: string; referencia: string; venceEn: string | null } | { requiereAccionEquipo: true }

export interface PasarelaPago {
  readonly id: 'manual'
  crearEnlace(p: { solicitudId: string; montoCentavos: number; concepto: string; clienteNombre: string }): Promise<EnlaceCreado>
  /** Valida la firma del aviso de la pasarela con el cuerpo crudo. null si no es válido. */
  verificarWebhook?(cuerpoCrudo: string, cabeceras: Headers): EventoPago | null
  reembolsar?(referencia: string, montoCentavos: number): Promise<{ referencia: string }>
}

export const pasarelaManual: PasarelaPago = {
  id: 'manual',
  async crearEnlace() {
    return { requiereAccionEquipo: true }
  },
}

export function pasarelaDe(id: 'manual'): PasarelaPago {
  void id
  return pasarelaManual
}
