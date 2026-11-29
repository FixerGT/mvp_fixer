import { test, expect } from '@playwright/test'
import { cerrarSesion, entrarCliente, fijarReloj } from './utils'
import { flujoHastaFinalizada } from './flujo-helpers'

const CLIENTE = { nombre: 'Cliente Ventana', telefono: '58366666', contrasena: 'clave-e2e-vent' }

test('ventana de confirmación vence sola', async ({ page, context }) => {
  const id = await flujoHastaFinalizada(page, context, CLIENTE, {})
  const isoVentanaVencida = '2026-12-01T20:00:00.000Z'
  await fijarReloj(page, isoVentanaVencida)
  await cerrarSesion(page)
  await entrarCliente(page, CLIENTE.telefono, CLIENTE.contrasena)
  await page.goto(`/mi-hogar/servicios/${id}`)
  await expect(page.getByText(/Confirmado automáticamente/i)).toBeVisible({ timeout: 20_000 })
})