import { expect, test } from '@playwright/test'
import { entrarEquipo, limpiarAlmacen } from './utils'

/*
 * El recorrido del panel no le tapa nada a nadie: la primera vez solo aparece una invitación en
 * la página. Si la persona lo abre, se cierra con Escape o con un botón visible de 44 px, y se
 * cierra solo si se abre un diálogo (nunca queda encima de uno).
 */
test('el recorrido del panel se ofrece sin tapar la página y se cierra con Escape', async ({ page }) => {
  await limpiarAlmacen(page)
  await entrarEquipo(page)
  await page.goto('/panel')

  const invitacion = page.getByRole('region', { name: 'Recorrido del panel' })
  await expect(invitacion).toBeVisible()
  // La bandeja se puede usar con la invitación en pantalla.
  await expect(page.getByRole('link', { name: 'Nueva solicitud' })).toBeVisible()

  await invitacion.getByRole('button', { name: 'Ver recorrido' }).click()
  await expect(invitacion).toHaveCount(0)
  const globo = page.locator('.driver-popover')
  await expect(globo).toBeVisible()
  await expect(globo.getByText('Te damos la bienvenida')).toBeVisible()

  const saltar = globo.getByRole('button', { name: 'Saltar recorrido' })
  await expect(saltar).toBeVisible()
  const caja = await saltar.boundingBox()
  expect(caja?.width ?? 0).toBeGreaterThanOrEqual(44)
  expect(caja?.height ?? 0).toBeGreaterThanOrEqual(44)

  // El foco queda dentro del globo.
  await page.keyboard.press('Tab')
  await expect
    .poll(() => page.evaluate(() => !!document.activeElement?.closest('.driver-popover')))
    .toBe(true)

  await page.keyboard.press('Escape')
  await expect(globo).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('fixer-recorrido-visto'))).toBe('1')

  // Ya visto: no vuelve a aparecer la invitación.
  await page.reload()
  await expect(page.getByRole('link', { name: 'Nueva solicitud' })).toBeVisible()
  await expect(invitacion).toHaveCount(0)
})

test('si se abre un diálogo, el recorrido se cierra', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'El atajo de teclado es de escritorio')
  await limpiarAlmacen(page)
  await entrarEquipo(page)
  await page.goto('/panel')
  await page.getByRole('button', { name: 'Ver recorrido guiado' }).click()
  const globo = page.locator('.driver-popover')
  await expect(globo).toBeVisible()

  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog', { name: 'Buscar en el panel' })).toBeVisible()
  await expect(globo).toHaveCount(0)
})
