import { test, expect } from '@playwright/test'
import { TELEFONO_ROSA, cerrarSesion, entrarCliente, entrarEquipo, entrarProveedor, fijarReloj, subirFotosDelMomento } from './utils'
import { CASA, RELOJ_DIA_SERVICIO, flujoHastaAsignada } from './flujo-helpers'

const CLIENTE_SC = { nombre: 'Cliente Sin Casa', telefono: '58355555' }

test('reclamo por llegada con baja confianza', async ({ page, context }) => {
  const id = await flujoHastaAsignada(page, CLIENTE_SC, { quienAbre: 'nadie' })

  // El personal marca la llegada sin código y a ~3 km de la casa.
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: CASA.lat + 0.02, longitude: CASA.lng + 0.02 })
  await fijarReloj(page, RELOJ_DIA_SERVICIO)
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto('/proveedor')
  await page.getByRole('link', { name: 'Abrir servicio' }).first().click()
  await subirFotosDelMomento(page.locator('#foto-fachada'))
  await page.getByRole('radio', { name: /No hay nadie en casa/i }).check({ force: true })
  await page.getByRole('button', { name: 'Confirmar llegada' }).click()
  await expect(page.getByText(/Llevas 0 de 3/i)).toBeVisible({ timeout: 20_000 })

  // El cliente recibe «¿No es así?» y abre un reclamo.
  await cerrarSesion(page)
  await entrarCliente(page, CLIENTE_SC.telefono)
  await page.goto('/mi-hogar')
  await expect(page.getByText('¿No es así?')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Abrir un reclamo' }).click()
  await page.getByRole('button', { name: 'Tengo un problema' }).click()
  await page.locator('textarea').first().fill('No llegó nadie y marcaron llegada desde lejos.')
  await page.getByRole('button', { name: 'Enviar reclamo' }).click()
  await expect(page.getByText(/reclamo|revisando/i).first()).toBeVisible({ timeout: 15_000 })

  // El equipo lo resuelve con la evidencia.
  await cerrarSesion(page)
  await entrarEquipo(page)
  await page.goto(`/panel/solicitud/${id}`)
  await page.getByLabel(/Nota para el historial/i).fill('Se confirma que el proveedor estaba lejos del punto.')
  await page.getByRole('button', { name: 'Resolver' }).click()
  await expect(page.getByText(/A favor del cliente/i).first()).toBeVisible({ timeout: 15_000 })
})
