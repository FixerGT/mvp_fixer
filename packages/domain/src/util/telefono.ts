/** Teléfonos de Guatemala: 8 dígitos. Se guardan sin espacios ni código de país. */
export function normalizarTelefono(valor: string): string {
  const digitos = valor.replace(/\D/g, '')
  return digitos.length === 11 && digitos.startsWith('502') ? digitos.slice(3) : digitos
}

export function esTelefonoGT(valor: string): boolean {
  return /^[2-7]\d{7}$/.test(normalizarTelefono(valor))
}

/** "55550000" → "5555 0000" */
export function formatoTelefono(valor: string): string {
  const d = normalizarTelefono(valor)
  return d.length === 8 ? `${d.slice(0, 4)} ${d.slice(4)}` : valor
}

/** Enlace de WhatsApp con mensaje prellenado. */
export function enlaceWhatsApp(telefono: string, mensaje: string): string {
  return `https://wa.me/502${normalizarTelefono(telefono)}?text=${encodeURIComponent(mensaje)}`
}
