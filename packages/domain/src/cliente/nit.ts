/**
 * NIT de Guatemala (SAT): números más un dígito verificador (módulo 11) que puede ser «K».
 * «CF» es consumidor final. PENDIENTE: contrastar con NIT reales del certificador FEL.
 */

export type ResultadoNit =
  | { ok: true; nit: string }
  | { ok: false; motivo: 'vacio' | 'formato' | 'digito' }

/** Quita guiones y espacios y pasa a mayúscula: "1234567-9" → "12345679". */
export function limpiarNit(valor: string): string {
  return valor.replace(/[\s-]/g, '').toUpperCase()
}

/** Dígito verificador esperado para el cuerpo del NIT (solo números). */
export function digitoVerificadorNit(cuerpo: string): string {
  let factor = cuerpo.length + 1
  let suma = 0
  for (const d of cuerpo) {
    suma += Number(d) * factor
    factor -= 1
  }
  const resto = (11 - (suma % 11)) % 11
  return resto === 10 ? 'K' : String(resto)
}

export function esConsumidorFinal(valor: string): boolean {
  return limpiarNit(valor) === 'CF'
}

/** Valida y devuelve el NIT en su forma normal («1234567-9» o «CF»). */
export function validarNit(valor: string): ResultadoNit {
  const limpio = limpiarNit(valor)
  if (limpio === '') return { ok: false, motivo: 'vacio' }
  if (limpio === 'CF') return { ok: true, nit: 'CF' }
  if (!/^\d{2,11}[0-9K]$/.test(limpio)) return { ok: false, motivo: 'formato' }
  const cuerpo = limpio.slice(0, -1)
  const dv = limpio.slice(-1)
  if (digitoVerificadorNit(cuerpo) !== dv) return { ok: false, motivo: 'digito' }
  return { ok: true, nit: `${cuerpo}-${dv}` }
}

export const MENSAJE_NIT: Record<'vacio' | 'formato' | 'digito', string> = {
  vacio: 'Escribe tu NIT o elige consumidor final.',
  formato: 'El NIT lleva solo números y, al final, un dígito o la letra K.',
  digito: 'Revisa tu NIT: el dígito final no coincide.',
}

export interface DatosFactura {
  /** «CF» o un NIT válido. */
  nit: string
  /** Nombre que sale en la factura. Con «CF» puede ser «Consumidor final». */
  nombre: string
}

export function validarDatosFactura(d: { nit: string; nombre: string }):
  | { ok: true; datos: DatosFactura }
  | { ok: false; campo: 'nit' | 'nombre'; mensaje: string } {
  const nit = validarNit(d.nit)
  if (!nit.ok) return { ok: false, campo: 'nit', mensaje: MENSAJE_NIT[nit.motivo] }
  const nombre = d.nombre.trim().replace(/\s+/g, ' ')
  if (nit.nit === 'CF') return { ok: true, datos: { nit: 'CF', nombre: nombre || 'Consumidor final' } }
  if (nombre.length < 2) return { ok: false, campo: 'nombre', mensaje: 'Escribe el nombre que va en la factura.' }
  if (nombre.length > 120) return { ok: false, campo: 'nombre', mensaje: 'El nombre es muy largo.' }
  return { ok: true, datos: { nit: nit.nit, nombre } }
}
