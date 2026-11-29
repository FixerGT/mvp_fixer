import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { hoyEnGuatemala, sumarDias } from '@fixer/domain'
import {
  crearCliente,
  entrarCliente,
  entrarEquipo,
  entrarProveedor,
  fijarReloj,
  fotoFalsa,
  limpiarAlmacen,
  cerrarSesion,
} from './utils'

export const RELOJ_ANTES_DIRECCION = '2026-11-28T18:00:00.000Z'
export const RELOJ_DIA_ANTES = '2026-11-29T06:00:00.000Z'
export const RELOJ_DIA_SERVICIO = '2026-11-30T14:00:00.000Z'

export function fechaServicioParaReloj(iso: string): string {
  return sumarDias(hoyEnGuatemala(new Date(iso)), 1)
}

export async function fijarRelojYRecargar(page: Page, iso: string) {
  await fijarReloj(page, iso)
  await page.reload()
}

export async function fijarCoordenadasCasa(page: Page, lat: number, lng: number) {
  await page.evaluate(
    ([la, ln]) => {
      const raw = localStorage.getItem('fixer-demo-v3')
      if (!raw) return
      const e = JSON.parse(raw) as { hogares: Array<{ privado?: { coordenadas: unknown } }> }
      const hogar = e.hogares[0]
      if (hogar?.privado) hogar.privado.coordenadas = { lat: la, lng: ln }
      localStorage.setItem('fixer-demo-v3', JSON.stringify(e))
    },
    [lat, lng] as const,
  )
}

/** `contrasena` ya no se usa: se entra con teléfono + código. */
export type ClienteDemo = { nombre: string; telefono: string; contrasena?: string }

export async function prepararClienteYSolicitud(
  page: Page,
  cliente: ClienteDemo,
  opts: { quienAbre?: 'yo' | 'nadie'; relojBase?: string } = {},
) {
  const relojBase = opts.relojBase ?? new Date().toISOString()
  await limpiarAlmacen(page)
  await fijarReloj(page, relojBase)
  await crearCliente(page, cliente)
  if (opts.quienAbre === 'nadie') {
    await fijarCoordenadasCasa(page, 14.63, -90.51)
  }
  const fecha = fechaServicioParaReloj(relojBase)
  await completarSolicitud(page, { quienAbre: opts.quienAbre, fecha })
  const id = page.url().split('/').pop() ?? ''
  expect(id.length).toBeGreaterThan(0)
  return { id, fecha }
}

export async function completarSolicitud(
  page: Page,
  opts: { quienAbre?: 'yo' | 'nadie'; fecha: string },
) {
  const quienAbre = opts.quienAbre ?? 'yo'

  const casaRadio = page.getByRole('radio', { name: /Casa de 1 nivel/i })
  await expect(casaRadio).toBeVisible({ timeout: 30_000 })
  await casaRadio.click({ force: true })
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('heading', { name: /Qué limpieza/i })).toBeVisible()

  await page.getByRole('radio', { name: /Limpieza básica/i }).click({ force: true })
  await expect(page.getByRole('checkbox', { name: /Refrigerador/i })).toBeVisible({ timeout: 10_000 })
  for (const extra of ['Refrigerador', 'Horno']) {
    await page.locator('label').filter({ hasText: extra }).first().click()
  }

  const abrirResumenMovil = page.getByRole('button', { name: /Tu solicitud/i })
  if (await abrirResumenMovil.isVisible().catch(() => false)) {
    await abrirResumenMovil.click()
  }
  const dialogoAbierto = await page
    .getByRole('dialog')
    .isVisible()
    .catch(() => false)
  const resumen = dialogoAbierto ? page.getByRole('dialog') : page.getByLabel('Tu solicitud')
  await expect(resumen.getByText('Limpieza básica')).toBeVisible()
  await expect(resumen.getByText('Refrigerador')).toBeVisible()
  await expect(resumen.getByText('Horno')).toBeVisible()
  if (dialogoAbierto) {
    await page.getByRole('button', { name: 'Listo' }).click()
  }

  await page.getByRole('button', { name: 'Continuar' }).click()

  await page.getByLabel('Fecha preferida').fill(opts.fecha)
  await page.getByRole('radio', { name: /Mañana/i }).click({ force: true })
  if (quienAbre === 'nadie') {
    await page.getByRole('radio', { name: /Nadie/i }).click({ force: true })
  } else {
    await page.getByRole('radio', { name: 'Yo', exact: true }).click({ force: true })
  }
  await page.getByRole('button', { name: 'Continuar' }).click()

  await page.getByRole('checkbox').filter({ hasText: /privacidad/i }).click({ force: true })
  await page.getByRole('button', { name: 'Enviar solicitud' }).click()
  await page.waitForURL('**/mi-hogar/servicios/**', { timeout: 60_000 })
}

export async function equipoCotiza(page: Page, solicitudId?: string) {
  await cerrarSesion(page)
  await entrarEquipo(page)
  if (solicitudId) await page.goto(`/panel/solicitud/${solicitudId}`)
  else {
    await page.goto('/panel')
    await page.getByRole('link', { name: /FX-/ }).first().click()
  }
  await page.getByLabel(/Monto \(Q\)/i).fill('350')
  await page.getByLabel(/Qué incluye/i).fill('Limpieza básica con extras')
  await page.getByRole('button', { name: 'Enviar cotización' }).click()
  await expect(page.getByText('Vigente')).toBeVisible({ timeout: 20_000 })
}

export async function clienteAceptaYPaga(
  page: Page,
  telefono: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- las pruebas largas aún pasan la contraseña
  ..._sinUso: unknown[]
) {
  await cerrarSesion(page)
  await entrarCliente(page, telefono)
  await page.goto('/mi-hogar')
  await page.getByRole('link', { name: /Ver y aceptar cotización/i }).click()
  await page.getByRole('button', { name: 'Aceptar cotización' }).click()

  await page.locator('#archivo-comprobante').setInputFiles(fotoFalsa())
  await page.getByRole('button', { name: 'Enviar comprobante' }).click()
  await expect(page.getByText(/revisión|verificado/i).first()).toBeVisible({ timeout: 20_000 })
}

export async function equipoVerificaYAsignaRosa(page: Page, solicitudId?: string) {
  await cerrarSesion(page)
  await entrarEquipo(page)
  if (solicitudId) await page.goto(`/panel/solicitud/${solicitudId}`)
  else {
    await page.goto('/panel')
    await page.getByRole('link', { name: /FX-/ }).first().click()
  }
  await page.getByRole('button', { name: 'Verificar pago' }).click()
  // Sin la casa verificada no se asigna (exigirHogarVerificado).
  await page.getByRole('radio', { name: /Por llamada/i }).check({ force: true })
  await page.getByRole('button', { name: 'Verificar casa' }).click()
  await expect(page.getByText('Verificada', { exact: true })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('radio', { name: /Rosa Méndez/i }).click({ force: true })
  await page.getByRole('button', { name: /Asignar a Rosa/i }).click()
  await expect(page.getByText(/Asignada a/i)).toBeVisible({ timeout: 20_000 })
}

/** El QR y el código solo aparecen el día del servicio, en el seguimiento con sesión. */
export async function codigoLlegadaCliente(
  page: Page,
  telefono: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- las pruebas largas aún pasan la contraseña
  ..._sinUso: unknown[]
) {
  await cerrarSesion(page)
  await entrarCliente(page, telefono)
  await page.goto('/mi-hogar')
  await fijarReloj(page, RELOJ_DIA_SERVICIO)
  // Navegación dentro de la página para conservar el reloj fijado.
  await page.getByRole('link', { name: 'Ver detalle' }).first().click()
  const codigo = await page.getByTestId('codigo-llegada').first().textContent({ timeout: 20_000 })
  if (!codigo || !/^\d{4}$/.test(codigo.trim())) {
    throw new Error(`Código de llegada no visible: ${codigo}`)
  }
  return codigo.trim()
}

export async function proveedorSinDireccionAntes(page: Page, fechaServicio: string) {
  const antes = sumarDias(fechaServicio, -2)
  await fijarRelojYRecargar(page, `${antes}T18:00:00.000Z`)
  await cerrarSesion(page)
  await entrarProveedor(page, '55550101')
  await page.goto('/proveedor')
  await expect(page.getByText('La dirección aparece el día anterior')).toBeVisible({ timeout: 15_000 })
}

export async function proveedorCompletaServicio(
  page: Page,
  context: { grantPermissions: (p: string[]) => Promise<void> },
  fechaServicio: string,
  opts: { codigo?: string; geolocalizacion?: { latitude: number; longitude: number } },
) {
  await context.grantPermissions(['geolocation'])
  if (opts.geolocalizacion) {
    await page.context().setGeolocation(opts.geolocalizacion)
  }

  await fijarReloj(page, RELOJ_DIA_ANTES)
  await cerrarSesion(page)
  await entrarProveedor(page, '55550101')
  await page.goto('/proveedor')
  await expect(page.getByText('5ta av')).toBeVisible({ timeout: 15_000 })

  await fijarReloj(page, RELOJ_DIA_SERVICIO)
  await page.reload()
  await page.getByRole('link', { name: 'Abrir servicio' }).click()

  await page.locator('#foto-fachada').setInputFiles(fotoFalsa())
  if (opts.codigo) {
    await page.getByRole('radio', { name: /Escribir el código/i }).check({ force: true })
    await page.getByLabel('Código de 4 números', { exact: true }).fill(opts.codigo)
  } else {
    await page.getByRole('radio', { name: /No hay nadie en casa/i }).check({ force: true })
  }
  await page.getByRole('button', { name: 'Confirmar llegada' }).click()
  await expect(page.getByText(/Mínimo 3/i)).toBeVisible({ timeout: 20_000 })

  await page.locator('#fotos-antes').setInputFiles([fotoFalsa(), fotoFalsa(), fotoFalsa()])
  await page.getByRole('button', { name: 'Subir fotos antes' }).click()
  await expect(page.getByRole('button', { name: 'Marcar salida' })).toBeVisible({ timeout: 45_000 })

  await page.locator('#fotos-despues').setInputFiles([fotoFalsa(), fotoFalsa(), fotoFalsa()])
  await page.getByRole('button', { name: 'Agregar fotos después' }).click()
  await expect(page.getByRole('button', { name: 'Marcar salida' })).toBeVisible({ timeout: 45_000 })

  await page.getByRole('button', { name: 'Marcar salida' }).click()
  await expect(page.getByText(/confirmación del cliente/i)).toBeVisible({ timeout: 20_000 })
}

export async function clienteConfirmaYCalifica(
  page: Page,
  telefono: string,
  _contrasena: string | undefined,
  solicitudId: string,
) {
  await cerrarSesion(page)
  await entrarCliente(page, telefono)
  await page.goto(`/mi-hogar/servicios/${solicitudId}`)
  await expect(page.getByText(/Rosa|Identidad verificada/i).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Todo bien' }).click()
  await expect(page.getByText(/Confirmaste|cerrada/i).first()).toBeVisible({ timeout: 20_000 })

  await page.getByRole('radio', { name: /5 estrellas/i }).check()
  await page.getByRole('button', { name: 'Enviar evaluación' }).click()
  await expect(page.getByText('¡Gracias por tu evaluación!')).toBeVisible({ timeout: 20_000 })
}

export async function flujoHastaFinalizada(
  page: Page,
  context: { grantPermissions: (p: string[]) => Promise<void> },
  cliente: ClienteDemo,
  opts: { quienAbre?: 'yo' | 'nadie'; sinCodigo?: boolean; geolocalizacion?: { latitude: number; longitude: number } },
) {
  const { id, fecha } = await prepararClienteYSolicitud(page, cliente, {
    quienAbre: opts.quienAbre,
    relojBase: RELOJ_DIA_ANTES,
  })
  await equipoCotiza(page, id)
  await clienteAceptaYPaga(page, cliente.telefono)
  await equipoVerificaYAsignaRosa(page, id)
  await proveedorSinDireccionAntes(page, fecha)
  const codigo = opts.sinCodigo ? undefined : await codigoLlegadaCliente(page, cliente.telefono)
  await proveedorCompletaServicio(page, context, fecha, { codigo, geolocalizacion: opts.geolocalizacion })
  return id
}