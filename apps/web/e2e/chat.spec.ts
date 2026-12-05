import { expect, test } from '@playwright/test'
import { TELEFONO_ROSA, cerrarSesion, entrarCliente, entrarEquipo, entrarProveedor } from './utils'
import { flujoHastaAsignada } from './flujo-helpers'

const CLIENTE = { nombre: 'Gabriela Chat', telefono: '58377777' }

test('cliente y personal se escriben sin compartir números; el equipo lo ve', async ({ page }) => {
  const id = await flujoHastaAsignada(page, CLIENTE)

  // El cliente le escribe a Rosa e intenta pasar su número: queda oculto.
  await cerrarSesion(page)
  await entrarCliente(page, CLIENTE.telefono)
  await page.goto(`/mi-hogar/servicios/${id}`)
  await expect(page.getByRole('heading', { name: 'Escríbele a Rosa' })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: /^Mensajes/ }).click()
  const hojaCliente = page.getByRole('dialog', { name: 'Escríbele a Rosa' })
  await expect(hojaCliente).toBeVisible()
  const campo = hojaCliente.getByLabel('Mensaje para Rosa')
  await expect(campo).toBeFocused()
  await campo.fill('Hola Rosa, mi número es 5555 1234')
  await campo.press('Enter')
  const logCliente = hojaCliente.getByRole('log', { name: 'Mensajes' })
  await expect(logCliente.getByText('Hola Rosa, mi número es •••')).toBeVisible()
  await expect(logCliente).not.toContainText('5555')
  await expect(hojaCliente.getByText(/los números y enlaces se ocultan/)).toBeVisible()
  // Shift+Enter hace un salto de línea, no envía.
  await campo.fill('Llego a la casa')
  await campo.press('Shift+Enter')
  await expect(campo).toHaveValue('Llego a la casa\n')
  await campo.fill('')
  await hojaCliente.getByRole('button', { name: 'Cerrar' }).click()
  await expect(hojaCliente).toBeHidden()

  // Rosa ve el aviso en su barra, abre la conversación y responde.
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto('/proveedor')
  const aviso = page.getByRole('link', { name: /Mensajes.*1 mensaje sin leer/ })
  await expect(aviso).toBeVisible({ timeout: 20_000 })
  await aviso.click()
  await page.waitForURL(`**/proveedor/servicio/${id}?mensajes=1`)
  const hojaRosa = page.getByRole('dialog', { name: 'Escríbele a Gabriela' })
  await expect(hojaRosa).toBeVisible({ timeout: 20_000 })
  await expect(hojaRosa.getByText('Hola Rosa, mi número es •••')).toBeVisible()
  await hojaRosa.getByLabel('Mensaje para Gabriela').fill('Hola Gabriela, llego a las 8:30')
  await hojaRosa.getByRole('button', { name: 'Enviar' }).click()
  await expect(hojaRosa.getByText('Hola Gabriela, llego a las 8:30')).toBeVisible()
  // Lo leyó: el aviso de la barra desaparece.
  await expect(page.getByRole('link', { name: /Mensajes/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(hojaRosa).toBeHidden()

  // El equipo ve la conversación en el detalle y escribe como «Equipo Fixer».
  await cerrarSesion(page)
  await entrarEquipo(page)
  await page.goto(`/panel/solicitud/${id}`)
  const seccion = page.locator('section#mensajes')
  await expect(seccion.getByText('Hola Rosa, mi número es •••')).toBeVisible({ timeout: 20_000 })
  await expect(seccion.getByText('Gabriela · Cliente')).toBeVisible()
  await expect(seccion.getByText('Rosa · Personal')).toBeVisible()
  await expect(seccion.getByText(/Se ocultó un contacto/)).toBeVisible()
  await seccion.getByLabel('Escribir como Equipo Fixer').fill('Hola a las dos, estamos pendientes')
  await seccion.getByRole('button', { name: 'Enviar' }).click()
  await expect(seccion.getByText('Hola a las dos, estamos pendientes')).toBeVisible()
  // La bitácora dice que se abrió el chat, sin los mensajes.
  await expect(page.getByText('Se abrió el chat del servicio')).toBeVisible()

  // El cliente ve la respuesta de Rosa y el mensaje del equipo.
  await cerrarSesion(page)
  await entrarCliente(page, CLIENTE.telefono)
  await expect(page.getByRole('link', { name: /Mensajes.*2 mensajes sin leer/ })).toBeVisible({ timeout: 20_000 })
  await page.goto(`/mi-hogar/servicios/${id}`)
  await page.getByRole('button', { name: /^Mensajes/ }).click()
  const log = page.getByRole('dialog', { name: 'Escríbele a Rosa' }).getByRole('log')
  await expect(log.getByText('Hola Gabriela, llego a las 8:30')).toBeVisible()
  await expect(log.getByText('Equipo Fixer')).toBeVisible()
})
