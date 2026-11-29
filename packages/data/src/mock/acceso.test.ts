import { PIN_DEMO_EQUIPO } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const AHORA = '2026-11-28T15:00:00.000Z'

const hogarNuevo = () => ({
  alias: 'Casa',
  tipo: 'casa' as const,
  habitaciones: 3,
  banos: 2,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'guatemala' as const, zona: 10 },
  privado: {
    direccion: '10 calle 5-20',
    referencias: '',
    acceso: { tipo: 'directo' as const, instrucciones: '' },
    coordenadas: null,
    personasDeConfianza: [],
  },
})

function repo() {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(),
    reloj: () => AHORA,
  })
}

describe('acceso (mock)', () => {
  it('crea cuenta con primera casa', async () => {
    const r = repo()
    const ok = await r.crearCuentaCliente({
      nombre: 'María Demo',
      telefono: '59990001',
      correo: 'maria@demo.test',
      contrasena: 'clave-demo',
      primerHogar: hogarNuevo(),
    })
    expect(ok.ok).toBe(true)
    if (!ok.ok) return
    const hogares = await r.listarHogares(ok.valor.id)
    expect(hogares).toHaveLength(1)
    const sesion = await r.iniciarSesionCliente({ telefono: '59990001', contrasena: 'clave-demo' })
    expect(sesion.ok).toBe(true)
  })

  it('rechaza teléfono duplicado al crear cuenta', async () => {
    const r = repo()
    await r.crearCuentaCliente({
      nombre: 'Uno',
      telefono: '59990002',
      correo: null,
      contrasena: 'clave-demo-1',
      primerHogar: hogarNuevo(),
    })
    const dup = await r.crearCuentaCliente({
      nombre: 'Copia',
      telefono: '59990002',
      correo: null,
      contrasena: 'otra-clave-9',
      primerHogar: hogarNuevo(),
    })
    expect(dup.ok).toBe(false)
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