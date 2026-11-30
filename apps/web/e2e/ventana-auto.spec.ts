import { test, expect } from '@playwright/test'
import { cerrarSesion, entrarCliente, fijarReloj } from './utils'
import { RELOJ_VENTANA_VENCIDA, flujoHastaFinalizada } from './flujo-helpers'

const CLIENTE = { nombre: 'Cliente Ventana', telefono: '58366666' }

test('ventana de confirmación vence sola', async ({ page, context }) => {
  const id = await flujoHastaFinalizada(page, context, CLIENTE)
  // Más de 24 h después de la salida, sin que el cliente responda.
  await fijarReloj(page, RELOJ_VENTANA_VENCIDA)
  await cerrarSesion(page)
  await entrarCliente(page, CLIENTE.telefono)
  await page.goto(`/mi-hogar/servicios/${id}`)
  await expect(page.getByText(/Confirmado automáticamente/i).first()).toBeVisible({ timeout: 20_000 })
})
