import { PGlite } from '@electric-sql/pglite'
import { afterEach, describe, expect, it } from 'vitest'
import { leerConfig } from '../config'
import { deCliente } from '../db/conexion'
import { usuarios, proveedores } from '../db/esquema'
import { sembrar } from '../db/semilla'
import { revisarAgenda } from '../servicios/solicitudes'
import { apiDePrueba, URL_API, type ApiDePrueba } from './api-de-prueba'

let api: ApiDePrueba | null = null
afterEach(async () => {
  await api?.cerrar()
  api = null
})

describe('lo que protege la publicación', () => {
  it('en producción la semilla solo crea al admin, sin cuentas de demostración', async () => {
    const c = deCliente(new PGlite())
    await c.migrar()
    await sembrar(c.db, { adminTelefono: '55550999', soloBase: true })
    const equipo = await c.db.select().from(usuarios)
    expect(equipo.map((u) => u.telefono)).toEqual(['55550999'])
    expect(await c.db.select().from(proveedores)).toHaveLength(0)
    await c.cerrar()
  })

  it('producción exige el teléfono del admin y enciende el segundo paso y el precio automático', () => {
    const base = { FIXER_ENTORNO: 'produccion', FIXER_PEPPER: 'x'.repeat(40), FIXER_ORIGENES: 'https://fixer.gt' }
    expect(() => leerConfig(base)).toThrow(/FIXER_ADMIN_TELEFONO/)
    const c = leerConfig({ ...base, FIXER_ADMIN_TELEFONO: '55550999' })
    expect(c.totpAdminObligatorio).toBe(true)
    expect(c.precioAutomatico).toBe(true)
    const piloto = leerConfig({ ...base, FIXER_ENTORNO: 'piloto' })
    expect(piloto.totpAdminObligatorio).toBe(true)
    expect(piloto.precioAutomatico).toBe(true)
  })

  it('fuera de desarrollo la fecha del pedido se valida siempre', () => {
    const ahora = '2026-12-01T16:00:00.000Z' // martes 1 dic, 10:00 en Guatemala
    expect(revisarAgenda({ fecha: '2026-12-02', turno: 'manana' }, ahora, 'produccion')).toBeNull()
    for (const fecha of ['2026-13-99', '2026-11-20', '2026-12-01', '2099-01-01']) {
      const r = revisarAgenda({ fecha, turno: 'manana' }, ahora, 'produccion')
      expect(r?.ok, fecha).toBe(false)
    }
    // El domingo 6 pide 48 h de aviso: mañana a la mañana ya no alcanza.
    expect(revisarAgenda({ fecha: '2026-12-06', turno: 'manana' }, '2026-12-05T16:00:00.000Z', 'produccion')?.ok).toBe(false)
  })

  it('quien no es del equipo no ve el teléfono ni el desempeño del personal; sin sesión, solo el nombre de pila', async () => {
    api = await apiDePrueba()
    const anonimo = await api.navegador().fetch(`${URL_API}/v1/proveedores`)
    const lista = (await anonimo.json()).valor as { nombre: string; telefono: string; reclamosPerdidos: number; municipios: string[] }[]
    expect(lista.length).toBeGreaterThan(0)
    for (const p of lista) {
      expect(p.telefono).toBe('')
      expect(p.reclamosPerdidos).toBe(0)
      expect(p.municipios).toEqual([])
      expect(p.nombre).not.toContain(' ')
    }
  })
})
