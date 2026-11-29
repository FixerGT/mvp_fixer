import { test, expect } from '@playwright/test'
import { limpiarAlmacen } from './utils'

const rutas = ['/', '/ingresar', '/trabaja', '/equipo/entrar']

test.describe('sin scroll horizontal', () => {
  for (const ruta of rutas) {
    test(ruta, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile-chrome', 'Solo móvil')
      await limpiarAlmacen(page)
      await page.goto(ruta)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      )
      expect(overflow).toBe(true)
    })
  }
})