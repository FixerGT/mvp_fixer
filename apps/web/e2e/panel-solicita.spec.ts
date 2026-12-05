import { expect, test } from '@playwright/test'
import { FECHA_SERVICIO, RELOJ_SOLICITUD } from './flujo-helpers'
import { cerrarSesion, entrarConCodigo, entrarEquipo, fijarReloj, limpiarAlmacen } from './utils'

/** Lucía Pérez (agente) en la semilla. */
const TELEFONO_LUCIA = '55550202'
/** Cliente que llama por teléfono; no tiene cuenta. */
const TELEFONO_CARMEN = '55559876'

test('el equipo pide por teléfono para un cliente nuevo; el cliente entra, acepta y ve su solicitud', async ({
  page,
}) => {
  await limpiarAlmacen(page)
  await fijarReloj(page, RELOJ_SOLICITUD)
  await entrarEquipo(page, TELEFONO_LUCIA)

  // Bandeja → Nueva solicitud. La invitación al recorrido va en la página: no tapa nada.
  await page.goto('/panel')
  await expect(page.getByRole('region', { name: 'Recorrido del panel' })).toBeVisible()
  await page.getByRole('link', { name: 'Nueva solicitud' }).click()
  await page.waitForURL('**/panel/solicitudes/nueva')

  // Cliente: no existe, se crea a su nombre con solo el nombre de pila.
  await page.getByLabel('Buscar por nombre o teléfono').fill('5555 9876')
  await expect(page.getByText('No encontramos a nadie con esa búsqueda.')).toBeVisible()
  await expect(page.getByLabel('Teléfono', { exact: true })).toHaveValue(TELEFONO_CARMEN)
  await page.getByLabel('Nombre y apellido').fill('Carmen')
  await page.getByRole('button', { name: 'Crear cliente' }).click()

  // Casa: la agrega el equipo (sin ubicación: esa la fija el cliente).
  await expect(page.getByRole('heading', { name: /^Casa/ })).toBeVisible()
  await page.getByRole('button', { name: 'Agregar casa' }).click()
  const dialogo = page.getByRole('dialog')
  await expect(dialogo.getByRole('button', { name: 'Usar mi ubicación actual' })).toHaveCount(0)
  await dialogo.getByLabel('Nombre corto').fill('Casa de Carmen')
  await dialogo.getByLabel('Dirección').fill('5ta av 12-34, Zona 10')
  await dialogo.getByLabel('Referencias').fill('Portón negro')
  await dialogo.getByRole('button', { name: 'Guardar casa' }).click()
  await expect(page.getByRole('radio', { name: /Casa de Carmen/ })).toBeChecked()
  await page.getByRole('button', { name: 'Continuar' }).click()

  // Servicio, fecha y turno: las mismas piezas del asistente del cliente.
  await page.getByRole('radio', { name: /Limpieza básica/i }).click({ force: true })
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Fecha preferida').fill(FECHA_SERVICIO)
  await page.locator('label').filter({ has: page.getByRole('radio', { name: /Mañana/i }) }).click()
  await expect(page.getByRole('radio', { name: /^Yo$/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Continuar' }).click()

  // Revisa y crea.
  await expect(page.getByText('Solicitud de Carmen')).toBeVisible()
  await expect(page.getByText(/acepta el aviso de privacidad cuando entre/)).toBeVisible()
  await page.getByRole('button', { name: 'Crear solicitud' }).click()
  await page.waitForURL(/\/panel\/solicitud\/[^/]+$/)
  await expect(page.getByRole('heading', { name: 'Carmen' })).toBeVisible()
  // En 390 px la bandeja queda oculta detrás del detalle: se busca la marca que se ve.
  await expect(page.getByText('Pedida por teléfono').filter({ visible: true }).first()).toBeVisible()

  // Bitácora: la cuenta y la solicitud quedan a nombre de Lucía.
  await page.goto('/panel/bitacora')
  const fila = page.getByRole('row').filter({ hasText: 'Abrió la cuenta del cliente por llamada' })
  await expect(fila).toContainText('Lucía Pérez · Agente')
  await expect(fila).toContainText('Carmen')
  await expect(page.getByRole('row').filter({ hasText: 'Creó la solicitud' })).toContainText('Lucía Pérez')

  // El cliente entra con su teléfono y su código.
  await cerrarSesion(page)
  await entrarConCodigo(page, '/ingresar', TELEFONO_CARMEN)
  await page.waitForURL('**/mi-hogar**', { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'Confirma tus datos' })).toBeVisible()
  await expect(page.getByLabel('Tu nombre completo')).toHaveValue('Carmen')
  await page.getByRole('button', { name: 'Guardar y seguir' }).click()
  await expect(page.getByText('Escribe tu nombre y tu apellido.')).toBeVisible()
  await page.getByLabel('Tu nombre completo').fill('Carmen López')
  await page.getByRole('checkbox', { name: /Acepto el aviso de privacidad/ }).check()
  await page.getByRole('button', { name: 'Guardar y seguir' }).click()

  await expect(page.getByRole('heading', { name: 'Hola, Carmen' })).toBeVisible()
  await expect(page.getByText('Casa de Carmen')).toBeVisible()
  await expect(page.getByText('FX-0001').first()).toBeVisible()

  // Solo una vez: al volver a entrar ya no se pide.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Hola, Carmen' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Confirma tus datos' })).toHaveCount(0)
})
