import { describe, expect, it } from 'vitest'
import { claveDeCuenta } from '@/features/acceso/hooks/use-sesion'

describe('borrador por cuenta (bug 6)', () => {
  it('dos cuentas distintas no comparten clave de storage', () => {
    const base = 'fixer-solicitud-borrador'
    const a = claveDeCuenta(base, { tipo: 'cliente', id: 'cuenta-a' })
    const b = claveDeCuenta(base, { tipo: 'cliente', id: 'cuenta-b' })
    expect(a).not.toBe(b)
    expect(a).toBe('fixer-solicitud-borrador:cliente:cuenta-a')
  })
})