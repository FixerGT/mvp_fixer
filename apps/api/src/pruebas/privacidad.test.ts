import { hogarDePrueba } from '@fixer/data/contrato'
import type { Actor } from '@fixer/domain'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { apiDePrueba, type ApiDePrueba } from './api-de-prueba'

const CODIGO = '123456'
let api: ApiDePrueba

beforeEach(async () => {
  api = await apiDePrueba({ reloj: () => '2026-11-28T15:00:00.000Z', codigo: CODIGO })
})
afterEach(async () => {
  await api.cerrar()
})

async function cliente(telefono: string, nombre: string) {
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo: 'cliente', telefono })
  const v = await n.repo.verificarCodigo({ tipo: 'cliente', telefono, codigo: CODIGO })
  if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
  const alta = await n.repo.crearCuentaCliente({ permisoAlta: v.valor.permisoAlta, nombre, primerHogar: hogarDePrueba() })
  if (!alta.ok) throw new Error(alta.error.codigo)
  const actor: Actor = { tipo: 'cliente', id: alta.valor.cliente.id, nombre }
  return { ...n, actor }
}

describe('privacidad: exportar y borrar la cuenta', () => {
  it('el titular se lleva sus datos, sin el enlace de seguimiento', async () => {
    const ana = await cliente('55551234', 'Ana Morales')
    const r = await ana.repo.exportarMisDatos(ana.actor)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect((r.valor.cuenta as { nombre: string }).nombre).toBe('Ana Morales')
    expect(JSON.stringify(r.valor)).not.toContain('"token"')
  })

  it('el equipo no puede exportar ni borrar cuentas por esta puerta', async () => {
    const ana = await cliente('55551235', 'Ana Morales')
    const falso: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea' }
    // Sin sesión de equipo, la API responde con la sesión real (la de Ana) y no con el actor mandado.
    const r = await ana.repo.exportarMisDatos(falso)
    expect(r.ok && (r.valor.cuenta as { nombre: string }).nombre).toBe('Ana Morales')
  })

  it('sin sesión no entrega nada', async () => {
    const anonimo = api.navegador()
    const r = await anonimo.repo.exportarMisDatos({ tipo: 'cliente', id: 'c-x', nombre: 'X' })
    expect(r.ok).toBe(false)
  })

  it('borrar anonimiza nombre y casa, y cierra la sesión', async () => {
    const ana = await cliente('55551236', 'Ana Morales')
    const r = await ana.repo.borrarMiCuenta(ana.actor)
    expect(r.ok).toBe(true)
    const despues = await ana.repo.exportarMisDatos(ana.actor)
    expect(despues.ok).toBe(false)
  })

  it('el teléfono queda libre para abrir una cuenta nueva', async () => {
    const ana = await cliente('55551237', 'Ana Morales')
    await ana.repo.borrarMiCuenta(ana.actor)
    const otra = await cliente('55551237', 'Otra Persona')
    const r = await otra.repo.exportarMisDatos(otra.actor)
    expect(r.ok && (r.valor.cuenta as { nombre: string }).nombre).toBe('Otra Persona')
  })
})
