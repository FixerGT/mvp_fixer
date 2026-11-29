import { CONTRASENA_DEMO_CLIENTES, PIN_DEMO_EQUIPO } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const AHORA = new Date('2026-11-28T15:00:00Z')

function repo() {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(AHORA),
    reloj: () => AHORA,
  })
}

describe('acceso (mock)', () => {
  it('inicia sesión con cliente demo por teléfono y contraseña de ejemplo', async () => {
    const r = repo()
    const res = await r.iniciarSesionCliente({
      telefono: '41230011',
      contrasena: CONTRASENA_DEMO_CLIENTES,
    })
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.valor.id).toBe('cli-gabriela')
  })

  it('rechaza teléfono duplicado al crear cuenta', async () => {
    const r = repo()
    const dup = await r.crearCuentaCliente({
      nombre: 'Copia',
      telefono: '41230011',
      correo: null,
      contrasena: 'otra-clave-9',
    })
    expect(dup.ok).toBe(false)

    const ok = await r.crearCuentaCliente({
      nombre: 'María Demo',
      telefono: '59990001',
      correo: 'maria@demo.test',
      contrasena: 'clave-demo',
    })
    expect(ok.ok).toBe(true)
    const lista = await r.listarClientes()
    expect(lista.some((c) => c.telefono === '59990001')).toBe(true)
  })

  it('inicia sesión de equipo solo con PIN de demostración', async () => {
    const r = repo()
    const mal = await r.iniciarSesionEquipo('u-andrea', '0000')
    expect(mal.ok).toBe(false)
    const bien = await r.iniciarSesionEquipo('u-lucia', PIN_DEMO_EQUIPO)
    expect(bien.ok).toBe(true)
    if (bien.ok) expect(bien.valor.rol).toBe('agente')
  })
})