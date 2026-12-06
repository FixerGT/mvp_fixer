import { describe, expect, it } from 'vitest'
import { DATOS_QUE_NO_PEDIMOS, INVENTARIO_DATOS } from '../privacidad/inventario'
import {
  REGLAS_ACCESO,
  comprobarCodigo,
  crearPermisoAlta,
  crearSesion,
  emitirCodigo,
  enEsperaDeCodigo,
  permisoAltaVigente,
  sesionVigente,
  type CodigoAcceso,
} from './codigo'
import { crearCuentaSchema, solicitarCodigoSchema, verificarCodigoSchema } from './esquemas'

const AHORA = '2026-11-29T15:00:00.000Z'
const TEL = '55559876'

function masMinutos(iso: string, min: number) {
  return new Date(new Date(iso).getTime() + min * 60_000).toISOString()
}

function emitir(codigos: CodigoAcceso[], codigo = '123456') {
  const r = emitirCodigo(codigos, { tipo: 'cliente', telefono: TEL, codigo, ahora: AHORA })
  if (!r.ok) throw new Error(r.error.mensaje)
  return r.valor.codigos
}

describe('reglas del código de acceso', () => {
  it('son las acordadas: 6 dígitos, 10 min, 5 intentos, 30 s entre códigos por entrada, 30 días', () => {
    expect(REGLAS_ACCESO).toMatchObject({
      digitosCodigo: 6,
      minutosValidezCodigo: 10,
      intentosMaximosCodigo: 5,
      segundosEntreCodigos: 30,
      diasSesion: 30,
    })
  })

  it('el código vale 10 minutos', () => {
    const codigos = emitir([])
    expect(codigos[0]!.expiraEn).toBe(masMinutos(AHORA, 10))
    const aTiempo = comprobarCodigo(codigos, { tipo: 'cliente', telefono: TEL, codigo: '123456', ahora: masMinutos(AHORA, 9) })
    expect(aTiempo.resultado.ok).toBe(true)
    const tarde = comprobarCodigo(codigos, { tipo: 'cliente', telefono: TEL, codigo: '123456', ahora: masMinutos(AHORA, 11) })
    expect(!tarde.resultado.ok && tarde.resultado.error.codigo).toBe('CODIGO_VENCIDO')
  })

  it('es de un solo uso', () => {
    const primera = comprobarCodigo(emitir([]), { tipo: 'cliente', telefono: TEL, codigo: '123456', ahora: AHORA })
    expect(primera.resultado.ok).toBe(true)
    const segunda = comprobarCodigo(primera.codigos, { tipo: 'cliente', telefono: TEL, codigo: '123456', ahora: AHORA })
    expect(!segunda.resultado.ok && segunda.resultado.error.codigo).toBe('CODIGO_VENCIDO')
  })

  it('solo sirve en la entrada para la que se pidió', () => {
    const r = comprobarCodigo(emitir([]), { tipo: 'equipo', telefono: TEL, codigo: '123456', ahora: AHORA })
    expect(r.resultado.ok).toBe(false)
  })

  it('al quinto intento fallido el código deja de servir', () => {
    let codigos = emitir([])
    for (let i = 1; i <= 4; i++) {
      const r = comprobarCodigo(codigos, { tipo: 'cliente', telefono: TEL, codigo: '000000', ahora: AHORA })
      expect(!r.resultado.ok && r.resultado.error.codigo).toBe('CODIGO_NO_COINCIDE')
      codigos = r.codigos
    }
    const quinto = comprobarCodigo(codigos, { tipo: 'cliente', telefono: TEL, codigo: '000000', ahora: AHORA })
    expect(!quinto.resultado.ok && quinto.resultado.error.codigo).toBe('INTENTOS_AGOTADOS')
    const correcto = comprobarCodigo(quinto.codigos, { tipo: 'cliente', telefono: TEL, codigo: '123456', ahora: AHORA })
    expect(correcto.resultado.ok).toBe(false)
  })

  it('pedir otro código anula el anterior', () => {
    const primero = emitir([], '111111')
    const despues = new Date(new Date(AHORA).getTime() + 31_000).toISOString()
    const r = emitirCodigo(primero, { tipo: 'cliente', telefono: TEL, codigo: '222222', ahora: despues })
    if (!r.ok) throw new Error(r.error.mensaje)
    const codigos = r.valor.codigos
    const viejo = comprobarCodigo(codigos, { tipo: 'cliente', telefono: TEL, codigo: '111111', ahora: despues })
    expect(viejo.resultado.ok).toBe(false)
    const nuevo = comprobarCodigo(codigos, { tipo: 'cliente', telefono: TEL, codigo: '222222', ahora: despues })
    expect(nuevo.resultado.ok).toBe(true)
  })

  it('espera 30 s entre códigos de la misma entrada; cliente, proveedor y equipo no se mezclan', () => {
    const uno = emitir([], '111111')
    expect(enEsperaDeCodigo(uno, { tipo: 'cliente', telefono: TEL, ahora: AHORA })).toBe(true)
    const mismo = emitirCodigo(uno, { tipo: 'cliente', telefono: TEL, codigo: '222222', ahora: AHORA })
    expect(!mismo.ok && mismo.error.codigo).toBe('DEMASIADOS_CODIGOS')
    // Otra entrada con el mismo teléfono sí puede.
    const equipo = emitirCodigo(uno, { tipo: 'equipo', telefono: TEL, codigo: '333333', ahora: AHORA })
    expect(equipo.ok).toBe(true)
    const proveedor = emitirCodigo(equipo.ok ? equipo.valor.codigos : uno, {
      tipo: 'proveedor',
      telefono: TEL,
      codigo: '444444',
      ahora: AHORA,
    })
    expect(proveedor.ok).toBe(true)
    // Otro teléfono no se ve afectado.
    expect(emitirCodigo(uno, { tipo: 'cliente', telefono: '55551111', codigo: '1', ahora: AHORA }).ok).toBe(true)
    // Pasada la espera, se puede volver a pedir en la misma entrada.
    const luego = emitirCodigo(uno, {
      tipo: 'cliente',
      telefono: TEL,
      codigo: '555555',
      ahora: new Date(new Date(AHORA).getTime() + 31_000).toISOString(),
    })
    expect(luego.ok).toBe(true)
  })

  it('la sesión dura 30 días', () => {
    const s = crearSesion({ tipo: 'equipo', cuentaId: 'u-andrea', ahora: AHORA, token: 't' })
    expect(s.expiraEn).toBe(masMinutos(AHORA, 30 * 24 * 60))
    expect(sesionVigente(s, masMinutos(AHORA, 29 * 24 * 60))).toBe(true)
    expect(sesionVigente(s, masMinutos(AHORA, 30 * 24 * 60 + 1))).toBe(false)
  })

  it('el permiso de alta vence y es de un solo uso', () => {
    const p = crearPermisoAlta({ telefono: TEL, token: 'x', ahora: AHORA })
    expect(permisoAltaVigente(p, masMinutos(AHORA, REGLAS_ACCESO.minutosAlta - 1))).toBe(true)
    expect(permisoAltaVigente(p, masMinutos(AHORA, REGLAS_ACCESO.minutosAlta + 1))).toBe(false)
    expect(permisoAltaVigente({ ...p, usado: true }, AHORA)).toBe(false)
  })
})

describe('esquemas de acceso', () => {
  it('pedir código exige teléfono de Guatemala y una entrada válida', () => {
    const ok = solicitarCodigoSchema.safeParse({ tipo: 'cliente', telefono: '5555 9876' })
    expect(ok.success && ok.data.telefono).toBe('55559876')
    expect(solicitarCodigoSchema.safeParse({ tipo: 'cliente', telefono: '123' }).success).toBe(false)
    expect(solicitarCodigoSchema.safeParse({ tipo: 'otro', telefono: '55559876' }).success).toBe(false)
  })

  it('el código tiene 6 dígitos', () => {
    expect(verificarCodigoSchema.safeParse({ tipo: 'equipo', telefono: '55559876', codigo: '123456' }).success).toBe(true)
    expect(verificarCodigoSchema.safeParse({ tipo: 'equipo', telefono: '55559876', codigo: '12345' }).success).toBe(false)
    expect(verificarCodigoSchema.safeParse({ tipo: 'equipo', telefono: '55559876', codigo: 'abcdef' }).success).toBe(false)
  })

  it('crear cuenta pide nombre y permiso de alta, sin contraseña', () => {
    expect(crearCuentaSchema.safeParse({ permisoAlta: 'p', nombre: 'Ana Pérez' }).success).toBe(true)
    expect(crearCuentaSchema.safeParse({ permisoAlta: 'p', nombre: 'A' }).success).toBe(false)
    expect(crearCuentaSchema.safeParse({ permisoAlta: '', nombre: 'Ana' }).success).toBe(false)
    expect(Object.keys(crearCuentaSchema.shape)).not.toContain('contrasena')
  })
})

describe('inventario de datos', () => {
  it('no pide metros cuadrados ni contraseñas', () => {
    const texto = INVENTARIO_DATOS.map((d) => `${d.dato} ${d.paraQue}`).join(' ').toLowerCase()
    expect(texto).not.toMatch(/metros|m²|contraseña/)
    expect(DATOS_QUE_NO_PEDIMOS).toContain('Contraseñas')
  })

  it('el pin de la casa sigue la regla de la dirección exacta', () => {
    const ubicacion = INVENTARIO_DATOS.find((d) => d.id === 'ubicacion')
    expect(ubicacion?.quienLoVe).toMatch(/igual que la dirección exacta/)
    expect(ubicacion?.obligatorio).toBe(false)
  })

  it('no repite ids', () => {
    expect(new Set(INVENTARIO_DATOS.map((d) => d.id)).size).toBe(INVENTARIO_DATOS.length)
  })
})
