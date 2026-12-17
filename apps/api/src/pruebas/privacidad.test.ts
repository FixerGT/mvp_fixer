import { hogarDePrueba } from '@fixer/data/contrato'
import type { Actor } from '@fixer/domain'
import { sql } from 'drizzle-orm'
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

  it('borrar también limpia las notas escritas en sus solicitudes', async () => {
    const ana = await cliente('55551238', 'Ana Morales')
    const [hogar] = await ana.repo.listarHogares(ana.actor.id)
    const s = await ana.repo.crearSolicitud(
      {
        idempotencyKey: '1b9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d',
        hogarId: hogar!.id,
        items: [{ servicioId: 'express', cantidad: 1 }],
        fecha: '2026-11-30',
        turno: 'manana',
        metodoPago: 'tarjeta',
        aceptaPrivacidad: true,
        notas: 'Tocar el timbre dos veces, la llave está con doña Marta',
      },
      ana.actor,
    )
    expect(s.ok).toBe(true)
    if (!s.ok) return
    const cancelada = await ana.repo.ejecutar(s.valor.id, { tipo: 'cancelar', motivo: 'Ya no la necesito' }, ana.actor)
    expect(cancelada.ok).toBe(true)
    expect((await ana.repo.borrarMiCuenta(ana.actor)).ok).toBe(true)
    const filas = await api.deps.conexion.db.execute(sql`select datos from solicitudes where id = ${s.valor.id}`)
    const texto = JSON.stringify(filas)
    expect(texto).not.toContain('doña Marta')
  })

  it('el teléfono queda libre para abrir una cuenta nueva', async () => {
    const ana = await cliente('55551237', 'Ana Morales')
    await ana.repo.borrarMiCuenta(ana.actor)
    const otra = await cliente('55551237', 'Otra Persona')
    const r = await otra.repo.exportarMisDatos(otra.actor)
    expect(r.ok && (r.valor.cuenta as { nombre: string }).nombre).toBe('Otra Persona')
  })
})
