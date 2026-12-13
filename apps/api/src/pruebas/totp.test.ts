import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { codigoDelPaso, pasoDe } from '../acceso/totp'
import { apiDePrueba, URL_API, type ApiDePrueba } from './api-de-prueba'

const CODIGO = '123456'
const ADMIN = '55550201'
/** Hora real fija: el TOTP se mide con `ahoraReal`, no con el reloj del negocio. */
let ahoraMs = 1_780_000_000_000
let api: ApiDePrueba

beforeEach(async () => {
  ahoraMs = 1_780_000_000_000
  api = await apiDePrueba({
    reloj: () => new Date(ahoraMs).toISOString(),
    codigo: CODIGO,
    deps: { ahoraReal: () => ahoraMs },
  })
})
afterEach(async () => {
  await api.cerrar()
})

interface Respuesta {
  ok: boolean
  valor: { secreto: string; otpauth: string; activo: boolean }
  error: { campos: Record<string, string> }
}

async function post(n: ReturnType<ApiDePrueba['navegador']>, ruta: string, cuerpo: unknown = {}) {
  const r = await n.fetch(`${URL_API}${ruta}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })
  return { estado: r.status, json: (await r.json()) as Respuesta }
}

async function entrarEquipo(totp?: string) {
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo: 'equipo', telefono: ADMIN })
  const r = await post(n, '/v1/acceso/verificar', { tipo: 'equipo', telefono: ADMIN, codigo: CODIGO, totp })
  return { n, r }
}

async function activar() {
  const { n } = await entrarEquipo()
  const ini = await post(n, '/v1/cuenta/totp/iniciar')
  const secreto = ini.json.valor.secreto as string
  const ok = await post(n, '/v1/cuenta/totp/confirmar', {
    codigo: codigoDelPaso(secreto, pasoDe(ahoraMs)),
  })
  expect(ok.json.ok).toBe(true)
  return secreto
}

describe('segundo paso del equipo (TOTP)', () => {
  it('sin activarlo, el equipo entra solo con el código del teléfono', async () => {
    const { r } = await entrarEquipo()
    expect(r.json.ok).toBe(true)
  })

  it('activarlo pide un código correcto de la app', async () => {
    const { n } = await entrarEquipo()
    const ini = await post(n, '/v1/cuenta/totp/iniciar')
    expect(ini.json.valor.otpauth).toContain('otpauth://totp/')
    const malo = await post(n, '/v1/cuenta/totp/confirmar', { codigo: '000000' })
    expect(malo.json.ok).toBe(false)
    const estado = await n.fetch(`${URL_API}/v1/cuenta/totp`)
    expect((await estado.json()).valor.activo).toBe(false)
  })

  it('el secreto se guarda cifrado, no en claro', async () => {
    const { n } = await entrarEquipo()
    const ini = await post(n, '/v1/cuenta/totp/iniciar')
    const secreto = ini.json.valor.secreto as string
    const filas = await api.deps.conexion.db.execute(
      `select totp_secreto from usuarios where id = 'u-andrea'` as never,
    )
    expect(JSON.stringify(filas)).not.toContain(secreto)
  })

  it('con el segundo paso activo, entrar sin código de la app falla', async () => {
    await activar()
    ahoraMs += 31_000
    const { r } = await entrarEquipo()
    expect(r.json.ok).toBe(false)
    expect(r.json.error.campos.totp).toBeTruthy()
  })

  it('con código incorrecto falla y con el correcto entra', async () => {
    const secreto = await activar()
    ahoraMs += 61_000
    const malo = await entrarEquipo('000000')
    expect(malo.r.json.ok).toBe(false)
    ahoraMs += 31_000
    const bueno = await entrarEquipo(codigoDelPaso(secreto, pasoDe(ahoraMs)))
    expect(bueno.r.json.ok).toBe(true)
  })

  it('el mismo código de la app no sirve dos veces', async () => {
    const secreto = await activar()
    ahoraMs += 61_000
    const codigo = codigoDelPaso(secreto, pasoDe(ahoraMs))
    expect((await entrarEquipo(codigo)).r.json.ok).toBe(true)
    expect((await entrarEquipo(codigo)).r.json.ok).toBe(false)
  })

  it('no se puede volver a empezar con el segundo paso ya activo', async () => {
    const secreto = await activar()
    ahoraMs += 61_000
    const { n } = await entrarEquipo(codigoDelPaso(secreto, pasoDe(ahoraMs)))
    const otra = await post(n, '/v1/cuenta/totp/iniciar')
    expect(otra.json.ok).toBe(false)
  })

  it('un cliente o alguien sin sesión no puede usar estas rutas', async () => {
    const anonimo = api.navegador()
    expect((await post(anonimo, '/v1/cuenta/totp/iniciar')).json.ok).toBe(false)
  })
})
