import { expect, test } from '@playwright/test'
import { limpiarAlmacen } from './utils'

test.describe('Fixer instalable', () => {
  // Respuestas del servidor: no cambian con el tamaño de pantalla.
  test.skip(({ isMobile }) => isMobile, 'Basta con correrlo una vez, en escritorio.')

  test('/manifest.webmanifest responde con nombre, colores, inicio e íconos', async ({ request }) => {
    const r = await request.get('/manifest.webmanifest')
    expect(r.ok()).toBe(true)
    const m = await r.json()
    expect(m).toMatchObject({
      name: 'Fixer',
      short_name: 'Fixer',
      display: 'standalone',
      start_url: '/abrir',
      scope: '/',
      theme_color: '#3B33E6',
      background_color: '#F8F8FF',
      lang: 'es-GT',
    })
    const iconos = m.icons as Array<{ src: string; sizes: string; purpose?: string }>
    expect(iconos.map((i) => `${i.sizes} ${i.purpose ?? 'any'}`).sort()).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ])
    for (const i of [...iconos, { src: '/apple-touch-icon.png' }]) {
      const icono = await request.get(i.src)
      expect(icono.ok(), i.src).toBe(true)
      expect(icono.headers()['content-type']).toBe('image/png')
    }
  })

  test('las páginas enlazan el manifest, el color de marca y el ícono de iPhone', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest')
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#3B33E6')
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png')
  })

  test('el service worker no se guarda en caché y solo pide a este sitio', async ({ request }) => {
    const r = await request.get('/sw.js')
    expect(r.ok()).toBe(true)
    expect(r.headers()['cache-control']).toContain('no-cache')
    expect(r.headers()['content-security-policy']).toContain("default-src 'self'")
    const codigo = await r.text()
    expect(codigo).toContain("'/sin-conexion'")
    expect(codigo).toContain("'/api/'")
  })

  test('sin conexión: pantalla simple que funciona sin JavaScript', async ({ browser }) => {
    const contexto = await browser.newContext({ javaScriptEnabled: false })
    const page = await contexto.newPage()
    await page.goto('/sin-conexion')
    await expect(page.getByRole('heading', { name: 'Sin conexión' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Intentar otra vez' })).toHaveAttribute('href', '/abrir')
    await contexto.close()
  })

  test('/abrir lleva a la landing sin sesión', async ({ page }) => {
    await limpiarAlmacen(page)
    await page.goto('/abrir')
    await page.waitForURL((u) => u.pathname === '/')
  })
})
