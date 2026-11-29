import {
  direccionSchema,
  type Cliente,
  type Direccion,
  type DireccionInput,
  type NuevaSolicitudInput,
} from '@fixer/domain'
import {
  aEntrada,
  municipioTieneZonas,
  validarEntrada,
  type Borrador,
  type Errores,
} from './borrador'

/** Lo que el formulario necesita saber de la cuenta del cliente. */
export type CuentaSolicitud = Pick<Cliente, 'nombre' | 'telefono' | 'direcciones'>

/**
 * Cómo se indica el lugar con cuenta:
 * - `guardada`: eligió una de sus direcciones;
 * - `nueva`: escribe otra dirección (o todavía no tiene ninguna guardada);
 * - `sin-elegir`: tiene direcciones guardadas y aún no elige.
 */
export type ModoLugar = 'guardada' | 'nueva' | 'sin-elegir'

const CAMPOS_LUGAR = ['municipioId', 'zona', 'direccion', 'referencias', 'inmueble'] as const

export const MENSAJE_ELEGIR_DIRECCION = 'Elige una dirección'

export function direccionElegida(b: Borrador, direcciones: readonly Direccion[]): Direccion | null {
  if (b.otraDireccion || !b.direccionId) return null
  return direcciones.find((d) => d.id === b.direccionId && d.activa) ?? null
}

export function modoLugar(b: Borrador, direcciones: readonly Direccion[]): ModoLugar {
  if (b.otraDireccion || direcciones.length === 0) return 'nueva'
  return direccionElegida(b, direcciones) ? 'guardada' : 'sin-elegir'
}

/**
 * Lo que se manda al repositorio cuando el cliente tiene cuenta.
 * El nombre y el teléfono salen de la cuenta. Con una dirección guardada, el lugar sale de ella
 * (el repositorio lo vuelve a tomar de la cuenta; aquí se copia para que el esquema lo valide).
 */
export function aEntradaConCuenta(
  b: Borrador,
  idempotencyKey: string,
  cuenta: CuentaSolicitud,
): NuevaSolicitudInput {
  const base = aEntrada(b, idempotencyKey)
  const cliente = { nombre: cuenta.nombre || b.nombre, telefono: cuenta.telefono }
  const d = direccionElegida(b, cuenta.direcciones)
  if (!d) return { ...base, cliente, direccionId: null }
  return {
    ...base,
    cliente,
    direccionId: d.id,
    municipioId: d.municipioId,
    zona: d.zona,
    direccion: d.direccion,
    referencias: d.referencias,
    inmueble: d.inmueble,
  }
}

/** Dirección para "Mis direcciones", si escribió otra y marcó "Guardar en mis direcciones". */
export function direccionAGuardar(b: Borrador, cuenta: CuentaSolicitud): DireccionInput | null {
  if (modoLugar(b, cuenta.direcciones) !== 'nueva' || !b.guardarDireccion) return null
  return {
    alias: b.aliasDireccion,
    municipioId: b.municipioId as DireccionInput['municipioId'],
    zona: municipioTieneZonas(b.municipioId) ? b.zona : null,
    direccion: b.direccion,
    referencias: b.referencias,
    inmueble: b.inmueble,
  }
}

/** Valida el borrador con cuenta: elegir dirección, el nombre de la dirección nueva y lo demás. */
export function validarConCuenta(
  b: Borrador,
  idempotencyKey: string,
  hoy: string,
  cuenta: CuentaSolicitud,
): Errores {
  const modo = modoLugar(b, cuenta.direcciones)
  const errores = validarEntrada(aEntradaConCuenta(b, idempotencyKey, cuenta), b, hoy)
  if (modo !== 'nueva') {
    // El lugar no se escribe: sale de la dirección guardada.
    for (const k of Object.keys(errores)) {
      if (CAMPOS_LUGAR.some((c) => k === c || k.startsWith(`${c}.`))) delete errores[k]
    }
  }
  if (modo === 'sin-elegir') errores.direccionId = MENSAJE_ELEGIR_DIRECCION

  const nueva = direccionAGuardar(b, cuenta)
  if (nueva) {
    const r = direccionSchema.safeParse(nueva)
    const alias = r.success ? undefined : r.error.issues.find((i) => i.path[0] === 'alias')
    if (alias) errores.aliasDireccion = alias.message
  }
  return errores
}
