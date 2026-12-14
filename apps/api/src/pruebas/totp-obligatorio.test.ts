import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { codigoDelPaso, pasoDe } from '../acceso/totp'
import { apiDePrueba, URL_API, type ApiDePrueba } from './api-de-prueba'

const CODIGO = '123456'
const ADMIN = '55550201'
const AHORA = 1_780_000_000_000
let api: ApiDePrueba

beforeEach(async () => {
  api = await apiDePrueba({
    reloj: () => new Date(AHORA).toISOString(),
    codigo: CODIGO,
    config: { totpAdminObligatorio: true },
    deps: { ahoraReal: () => AHORA },
  })
})
afterEach(async () => {
  await api.cerrar()
})

async function post(n: ReturnType<ApiDePrueba['navegador']>, ruta: string, cuerpo: unknown = {}) {
  const r = await n.fetch(`${URL_API}${ruta}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })
  return { estado: r.status, json: (await r.json()) as { ok: boolean; valor: { secreto: string } } }
}

async function entrarAdmin() {
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo: 'equipo', telefono: ADMIN })
  const r = await post(n, '/v1/acceso/verificar', { tipo: 'equipo', telefono: ADMIN, codigo: CODIGO })
  expect(r.json.ok).toBe(true)
  return n
}

describe('segundo paso obligatorio para administración', () => {
  it('sin segundo paso, el admin solo puede activarlo: el resto del panel le dice que falta', async () => {
    const n = await entrarAdmin()
    const panel = await n.fetch(`${URL_API}/v1/solicitudes`)
    expect(panel.status).toBe(403)
    expect((await panel.json()).error.mensaje).toContain('segundo paso')

    const sesion = await n.fetch(`${URL_API}/v1/acceso/sesion`)
    expect(sesion.status).toBe(200)
    const estado = await n.fetch(`${URL_API}/v1/cuenta/totp`)
    expect((await estado.json()).valor).toEqual({ activo: false, obligatorio: true })
    const ini = await post(n, '/v1/cuenta/totp/iniciar')
    expect(ini.json.ok).toBe(true)
  })

  it('al activarlo, el panel se abre', async () => {
    const n = await entrarAdmin()
    const ini = await post(n, '/v1/cuenta/totp/iniciar')
    const ok = await post(n, '/v1/cuenta/totp/confirmar', {
      codigo: codigoDelPaso(ini.json.valor.secreto, pasoDe(AHORA)),
    })
    expect(ok.json.ok).toBe(true)
    const panel = await n.fetch(`${URL_API}/v1/solicitudes`)
    expect(panel.status).toBe(200)
  })
})
