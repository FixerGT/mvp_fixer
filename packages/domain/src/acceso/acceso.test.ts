import { describe, expect, it } from 'vitest'
import { contrasenaCoincide, hashContrasena, CONTRASENA_DEMO_CLIENTES } from './contrasena'
import { crearCuentaSchema, iniciarSesionSchema } from './esquemas'

describe('acceso (esquemas)', () => {
  it('crear cuenta exige teléfono GT y contraseña ≥ 8', () => {
    const ok = crearCuentaSchema.safeParse({
      nombre: 'Ana Pérez',
      telefono: '5555 0000',
      correo: '',
      contrasena: 'mi-clave-1',
    })
    expect(ok.success).toBe(true)
    if (ok.success) expect(ok.data.telefono).toBe('55550000')

    const mal = crearCuentaSchema.safeParse({
      nombre: 'A',
      telefono: '123',
      contrasena: 'corta',
    })
    expect(mal.success).toBe(false)
  })

  it('iniciar sesión acepta teléfono o correo', () => {
    expect(
      iniciarSesionSchema.safeParse({ telefono: '41230011', contrasena: 'x' }).success,
    ).toBe(true)
    expect(
      iniciarSesionSchema.safeParse({ correo: 'a@b.demo', contrasena: 'x' }).success,
    ).toBe(true)
    expect(iniciarSesionSchema.safeParse({ contrasena: 'x' }).success).toBe(false)
  })
})

describe('acceso (hash demo)', () => {
  it('hash SHA-256 estable para la contraseña de ejemplo', async () => {
    const h = await hashContrasena(CONTRASENA_DEMO_CLIENTES)
    expect(h).toBe('6d1aba4e833557fe0071ee449d512dea36d3ec5369cb1bad9d78a37ce723217e')
    expect(await contrasenaCoincide(CONTRASENA_DEMO_CLIENTES, h)).toBe(true)
    expect(await contrasenaCoincide('otra', h)).toBe(false)
  })
})