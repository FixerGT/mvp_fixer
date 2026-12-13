import { describe, expect, it } from 'vitest'
import {
  base32,
  cifrarSecreto,
  codigoDelPaso,
  desdeBase32,
  descifrarSecreto,
  pasoDe,
  secretoNuevo,
  urlOtpauth,
  verificarTotp,
} from './totp'

// Vectores del RFC 6238 (SHA-1, secreto ASCII "12345678901234567890"), recortados a 6 dígitos.
const SECRETO_RFC = base32(Buffer.from('12345678901234567890'))

describe('TOTP (RFC 6238)', () => {
  it('coincide con los vectores del RFC', () => {
    expect(codigoDelPaso(SECRETO_RFC, Math.floor(59 / 30))).toBe('287082')
    expect(codigoDelPaso(SECRETO_RFC, Math.floor(1111111109 / 30))).toBe('081804')
    expect(codigoDelPaso(SECRETO_RFC, Math.floor(1234567890 / 30))).toBe('005924')
    expect(codigoDelPaso(SECRETO_RFC, Math.floor(20000000000 / 30))).toBe('353130')
  })

  it('base32 va y vuelve', () => {
    const s = secretoNuevo()
    expect(s).toMatch(/^[A-Z2-7]{32}$/)
    expect(base32(desdeBase32(s))).toBe(s)
    expect(() => desdeBase32('no*valido')).toThrow()
  })

  it('acepta el paso actual y el vecino, y rechaza lo demás', () => {
    const ahora = 1_700_000_000_000
    const p = pasoDe(ahora)
    expect(verificarTotp(SECRETO_RFC, codigoDelPaso(SECRETO_RFC, p), ahora)).toBe(p)
    expect(verificarTotp(SECRETO_RFC, codigoDelPaso(SECRETO_RFC, p - 1), ahora)).toBe(p - 1)
    expect(verificarTotp(SECRETO_RFC, codigoDelPaso(SECRETO_RFC, p + 1), ahora)).toBe(p + 1)
    expect(verificarTotp(SECRETO_RFC, codigoDelPaso(SECRETO_RFC, p - 2), ahora)).toBeNull()
    expect(verificarTotp(SECRETO_RFC, '000000', ahora)).toBeNull()
    expect(verificarTotp(SECRETO_RFC, 'abcdef', ahora)).toBeNull()
    expect(verificarTotp(SECRETO_RFC, '12345', ahora)).toBeNull()
  })

  it('no deja usar dos veces el mismo código (ni uno más viejo)', () => {
    const ahora = 1_700_000_000_000
    const p = pasoDe(ahora)
    const codigo = codigoDelPaso(SECRETO_RFC, p)
    expect(verificarTotp(SECRETO_RFC, codigo, ahora, p)).toBeNull()
    expect(verificarTotp(SECRETO_RFC, codigoDelPaso(SECRETO_RFC, p - 1), ahora, p)).toBeNull()
    expect(verificarTotp(SECRETO_RFC, codigoDelPaso(SECRETO_RFC, p + 1), ahora, p)).toBe(p + 1)
  })

  it('el secreto se guarda cifrado y solo abre con el mismo pepper', () => {
    const pepper = 'x'.repeat(40)
    const s = secretoNuevo()
    const guardado = cifrarSecreto(pepper, s)
    expect(guardado).not.toContain(s)
    expect(descifrarSecreto(pepper, guardado)).toBe(s)
    expect(() => descifrarSecreto('y'.repeat(40), guardado)).toThrow()
    expect(cifrarSecreto(pepper, s)).not.toBe(guardado) // iv distinto en cada cifrado
  })

  it('arma el enlace otpauth', () => {
    const u = urlOtpauth('ABC234', 'Andrea')
    expect(u).toMatch(/^otpauth:\/\/totp\/Fixer%3AAndrea\?secret=ABC234&issuer=Fixer/)
    expect(u).toContain('digits=6')
    expect(u).toContain('period=30')
  })
})
