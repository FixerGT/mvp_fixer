import { test, expect } from '@playwright/test'
import { cerrarSesion, entrarCliente, entrarEquipo, entrarProveedor, fijarReloj, fotoFalsa } from './utils'
import {
  clienteAceptaYPaga,
  equipoCotiza,
  equipoVerificaYAsignaRosa,
  prepararClienteYSolicitud,
  RELOJ_DIA_ANTES,
  RELOJ_DIA_SERVICIO,
} from './flujo-helpers'

const CLIENTE_SC = { nombre: 'Cliente Sin Casa', telefono: '58355555', contrasena: 'clave-e2e-sc' }
const CASA = { lat: 14.63, lng: -90.51 }

test('reclamo por llegada con baja confianza', async ({ page, context }) => {
  const { id } = await prepararClienteYSolicitud(page, CLIENTE_SC, {
    quienAbre: 'nadie',
    relojBase: RELOJ_DIA_ANTES,
  })
  await equipoCotiza(page, id)
  await clienteAceptaYPaga(page, CLIENTE_SC.telefono, CLIENTE_SC.contrasena)
  await equipoVerificaYAsignaRosa(page, id)

  await context.grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: CASA.lat + 0.02, longitude: CASA.lng + 0.02 })

  await fijarReloj(page, RELOJ_DIA_SERVICIO)
  await cerrarSesion(page)
  await entrarProveedor(page, '55550101')
  await page.goto('/proveedor')
  await page.getByRole('link', { name: 'Abrir servicio' }).click()
  await page.locator('#foto-fachada').setInputFiles(fotoFalsa())
  await page.getByRole('button', { name: 'Confirmar llegada' }).click()

  await cerrarSesion(page)
  await entrarCliente(page, CLIENTE_SC.telefono, CLIENTE_SC.contrasena)
  await page.goto('/mi-hogar')
  await expect(page.getByText('¿No es así?')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Abrir un reclamo' }).click()
  await page.getByRole('button', { name: 'Tengo un problema' }).click()
  await page.locator('textarea').first().fill('No llegó nadie y marcaron llegada desde lejos.')
  await page.getByRole('button', { name: 'Enviar reclamo' }).click()
  await expect(page.getByText(/reclamo|revisando/i)).toBeVisible({ timeout: 15_000 })

  await cerrarSesion(page)
  await entrarEquipo(page)
  await page.goto(`/panel/solicitud/${id}`)
  await page.getByLabel(/Nota para el historial/i).fill('Se confirma que el proveedor estaba lejos del punto.')
  await page.getByRole('button', { name: 'Resolver' }).click()
  await expect(page.getByText(/A favor del cliente/i)).toBeVisible({ timeout: 15_000 })
})