import { expect, test } from '@playwright/test'
import { entrarEquipo, limpiarAlmacen } from './utils'

/*
 * La primera visita real abre la guía sola. El navegador de las pruebas no: así el resto de
 * los flujos no queda tapado. Desde el signo ? se abre cuando hace falta, y Escape la cierra.
 */
test('la guía del panel se abre desde el signo ? y se cierra con Escape', async ({ page }) => {
  await limpiarAlmacen(page)
  await entrarEquipo(page)
  await page.goto('/panel')

  await expect(page.locator('.driver-popover')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Nueva solicitud' })).toBeVisible()

  await page.getByRole('button', { name: 'Ayuda' }).click()
  const ayuda = page.getByRole('dialog', { name: 'Ayuda' })
  await expect(ayuda.getByText('¿Qué es una solicitud?')).toBeVisible()
  await ayuda.getByRole('button', { name: 'Ver recorrido' }).click()
  await expect(ayuda).toHaveCount(0)

  const globo = page.locator('.driver-popover')
  await expect(globo).toBeVisible()
  await expect(globo.getByText('Te damos la bienvenida')).toBeVisible()

  const saltar = globo.getByRole('button', { name: 'Saltar recorrido' })
  await expect(saltar).toBeVisible()
  const caja = await saltar.boundingBox()
  expect(caja?.width ?? 0).toBeGreaterThanOrEqual(44)
  expect(caja?.height ?? 0).toBeGreaterThanOrEqual(44)

  await page.keyboard.press('Tab')
  await expect
    .poll(() => page.evaluate(() => !!document.activeElement?.closest('.driver-popover')))
    .toBe(true)

  await page.keyboard.press('Escape')
  await expect(globo).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('fixer-recorrido-visto'))).toBe('1')
  expect(await page.evaluate(() => localStorage.getItem('fixer-recorrido-visto:equipo'))).toBe('1')

  await page.reload()
  await expect(page.getByRole('link', { name: 'Nueva solicitud' })).toBeVisible()
  await expect(page.locator('.driver-popover')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ayuda' })).toBeVisible()
})

test('si se abre un diálogo, el recorrido se cierra', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'El atajo de teclado es de escritorio')
  await limpiarAlmacen(page)
  await entrarEquipo(page)
  await page.goto('/panel')
  await page.getByRole('button', { name: 'Ayuda' }).click()
  await page.getByRole('dialog', { name: 'Ayuda' }).getByRole('button', { name: 'Ver recorrido' }).click()
  const globo = page.locator('.driver-popover')
  await expect(globo).toBeVisible()

  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog', { name: 'Buscar en el panel' })).toBeVisible()
  await expect(globo).toHaveCount(0)
})
