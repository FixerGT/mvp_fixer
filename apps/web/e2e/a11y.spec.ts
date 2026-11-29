import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { limpiarAlmacen } from './utils'

const pantallas = ['/', '/ingresar', '/trabaja', '/equipo/entrar', '/proveedor/entrar', '/ingresar?modo=crear']

test('sin violaciones serias en pantallas públicas', async ({ page }) => {
  await limpiarAlmacen(page)
  for (const url of pantallas) {
    await page.goto(url)
    const resultado = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .disableRules(['color-contrast'])
      .analyze()
    const serias = resultado.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    expect(serias, `En ${url}`).toEqual([])
  }
})