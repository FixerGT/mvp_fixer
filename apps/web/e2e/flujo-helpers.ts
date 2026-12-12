import { CLAVE_DATOS_DEMO } from '../src/features/acceso/lib/claves'
import type { BrowserContext, Page } from '@playwright/test'
import { expect } from '@playwright/test'
import {
  API_E2E,
  MODO_E2E,
  TELEFONO_ROSA,
  cerrarSesion,
  estadoGuardado,
  crearCliente,
  entrarCliente,
  entrarEquipo,
  entrarProveedor,
  fijarReloj,
  fotoFalsa,
  limpiarAlmacen,
  subirFotosDelMomento,
} from './utils'
import { trazoQr } from '../src/features/seguimiento/model/qr'

/*
 * Línea de tiempo de los flujos largos (hora de Guatemala = UTC−6). El reloj queda fijo en cada
 * paso, así que las pruebas no dependen del día en que se corren.
 */
/** Sábado 28, 10:00: el cliente pide, el equipo cotiza, se paga y se asigna. */
export const RELOJ_SOLICITUD = '2026-11-28T16:00:00.000Z'
/** Domingo 29, 12:00: el día anterior; el personal ya ve la dirección. */
export const RELOJ_DIA_ANTES = '2026-11-29T18:00:00.000Z'
/** Lunes 30, 9:00: día del servicio, turno de la mañana. */
export const RELOJ_DIA_SERVICIO = '2026-11-30T15:00:00.000Z'
/** Lunes 30, 12:30: el servicio dura al menos 3 h; fotos después y salida. */
export const RELOJ_SALIDA = '2026-11-30T18:30:00.000Z'
export const FECHA_SERVICIO = '2026-11-30'
/** Miércoles 2 de diciembre, 10:00: ya pasaron más de 24 h desde la salida. */
export const RELOJ_VENTANA_VENCIDA = '2026-12-02T16:00:00.000Z'

/** Coordenadas de la casa en las pruebas de llegada con ubicación. */
export const CASA = { lat: 14.63, lng: -90.51 }

export async function fijarCoordenadasCasa(page: Page, lat: number, lng: number) {
  if (MODO_E2E === 'http') {
    const r = await page.request.post(`${API_E2E}/v1/pruebas/coordenadas-casa`, {
      data: { lat, lng },
    })
    if (!r.ok()) throw new Error(`No se pudo mover el pin: ${r.status()}`)
    return
  }
  await page.evaluate(
    ([la, ln, clave]) => {
      const raw = localStorage.getItem(clave)
      if (!raw) return
      const e = JSON.parse(raw) as { hogares: Array<{ privado?: { coordenadas: unknown } }> }
      const hogar = e.hogares[0]
      if (hogar?.privado) hogar.privado.coordenadas = { lat: la, lng: ln }
      localStorage.setItem(clave, JSON.stringify(e))
    },
    [lat, lng, CLAVE_DATOS_DEMO] as const,
  )
}

/** `contrasena` ya no se usa: se entra con teléfono + código. */
export type ClienteDemo = { nombre: string; telefono: string; contrasena?: string }

export async function prepararClienteYSolicitud(
  page: Page,
  cliente: ClienteDemo,
  opts: { quienAbre?: 'yo' | 'nadie' } = {},
) {
  await limpiarAlmacen(page)
  await fijarReloj(page, RELOJ_SOLICITUD)
  await crearCliente(page, cliente)
  if (opts.quienAbre === 'nadie') {
    await fijarCoordenadasCasa(page, CASA.lat, CASA.lng)
  }
  await completarSolicitud(page, { quienAbre: opts.quienAbre, fecha: FECHA_SERVICIO })
  const id = page.url().split('/').pop() ?? ''
  expect(id.length).toBeGreaterThan(0)
  return { id, fecha: FECHA_SERVICIO }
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

  await page.getByRole('radio', { name: /Express/i }).click({ force: true })
  await expect(page.getByRole('checkbox', { name: /Patio hasta 20/i })).toBeVisible({ timeout: 10_000 })
  for (const extra of ['Patio hasta 20 m²', 'Área de mascotas']) {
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
  await expect(resumen.getByText('Express')).toBeVisible()
  await expect(resumen.getByText('Patio hasta 20 m²')).toBeVisible()
  await expect(resumen.getByText('Área de mascotas')).toBeVisible()
  if (dialogoAbierto) {
    await page.getByRole('button', { name: 'Listo' }).click()
  }

  await page.getByRole('button', { name: 'Continuar' }).click()

  await page.getByLabel('Fecha preferida').fill(opts.fecha)
  // Las tarjetas de opción esconden el radio (sr-only): se toca la tarjeta, como una persona.
  await page.locator('label').filter({ has: page.getByRole('radio', { name: /Mañana/i }) }).click()
  const quien = quienAbre === 'nadie' ? /Nadie/i : /^Yo$/
  await page.locator('label').filter({ has: page.getByRole('radio', { name: quien }) }).click()
  await expect(page.getByRole('radio', { name: quien })).toBeChecked()
  await page.getByRole('button', { name: 'Continuar' }).click()

  // El nombre accesible incluye el enlace «Leer el aviso»: se busca por la etiqueta.
  await page.getByRole('checkbox', { name: /Acepto el aviso de privacidad/i }).check()
  await page.getByRole('button', { name: 'Enviar solicitud' }).click()
  await page.waitForURL('**/mi-hogar/servicios/**', { timeout: 60_000 })
}

export async function equipoCotiza(page: Page, solicitudId: string) {
  await cerrarSesion(page)
  await entrarEquipo(page)
  await page.goto(`/panel/solicitud/${solicitudId}`)
  await page.getByLabel(/Monto \(Q\)/i).fill('350')
  await page.getByLabel(/Qué incluye/i).fill('Express con extras')
  await page.getByRole('button', { name: 'Enviar cotización' }).click()
  await expect(page.getByText('Vigente')).toBeVisible({ timeout: 20_000 })
}

export async function clienteAceptaYPaga(page: Page, telefono: string) {
  await cerrarSesion(page)
  await entrarCliente(page, telefono)
  await page.goto('/mi-hogar')
  await page.getByRole('link', { name: /Ver y aceptar cotización/i }).click()
  await page.getByRole('button', { name: 'Aceptar cotización' }).click()

  await page.locator('#archivo-comprobante').setInputFiles(fotoFalsa())
  await page.getByRole('button', { name: 'Enviar comprobante' }).click()
  await expect(page.getByText('Recibimos tu comprobante', { exact: false }).first()).toBeVisible({ timeout: 20_000 })
}

/** Verifica el pago y la casa (sin casa verificada no se asigna) y asigna a Rosa. */
export async function equipoVerificaYAsignaRosa(page: Page, solicitudId: string) {
  await cerrarSesion(page)
  await entrarEquipo(page)
  await page.goto(`/panel/solicitud/${solicitudId}`)
  await page.getByRole('button', { name: 'Verificar pago' }).click()
  await page.getByRole('radio', { name: /Por llamada/i }).check({ force: true })
  await page.getByRole('button', { name: 'Verificar casa' }).click()
  await expect(page.getByText('Verificada', { exact: true })).toBeVisible({ timeout: 20_000 })
  // Con la API, la lista se habilita cuando llega la casa verificada: se espera y se confirma.
  const rosa = page.getByRole('radio', { name: /Rosa Méndez/i })
  await expect(async () => {
    await expect(rosa).toBeEnabled({ timeout: 2_000 })
    await rosa.click({ force: true })
    await expect(rosa).toBeChecked({ timeout: 2_000 })
  }).toPass({ timeout: 20_000 })
  await page.getByRole('button', { name: /Asignar a Rosa/i }).click()
  await expect(page.getByText(/Asignada a/i).first()).toBeVisible({ timeout: 20_000 })
}

/** Antes del día anterior, el personal asignado todavía no ve la dirección. */
export async function proveedorSinDireccionAntes(page: Page) {
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto('/proveedor')
  await expect(page.getByText('La dirección aparece el día anterior')).toBeVisible({ timeout: 15_000 })
}

/** El día anterior ya aparece la dirección. */
export async function proveedorVeDireccionDiaAntes(page: Page) {
  await fijarReloj(page, RELOJ_DIA_ANTES)
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto('/proveedor')
  await expect(page.getByText('5ta av').first()).toBeVisible({ timeout: 15_000 })
}

/** El QR y el código solo aparecen el día del servicio, en el seguimiento con sesión. */
export async function codigoLlegadaCliente(page: Page, telefono: string, solicitudId: string) {
  await fijarReloj(page, RELOJ_DIA_SERVICIO)
  await cerrarSesion(page)
  await entrarCliente(page, telefono)
  await page.goto(`/mi-hogar/servicios/${solicitudId}`)
  const codigo = (await page.getByTestId('codigo-llegada').first().textContent({ timeout: 20_000 }))?.trim()
  if (!codigo || !/^\d{4}$/.test(codigo)) {
    throw new Error(`Código de llegada no visible: ${codigo}`)
  }
  return codigo
}

/**
 * Contenido del QR que muestra el cliente el día del servicio.
 * El SVG no trae el texto y no hay lector de QR en las dependencias, así que se arma con los
 * datos guardados (mock o API en modo de pruebas) y se comprueba que el dibujo en pantalla es
 * exactamente el QR de ese texto (mismo trazo).
 */
export async function contenidoQrCliente(page: Page, telefono: string, solicitudId: string) {
  await fijarReloj(page, RELOJ_DIA_SERVICIO)
  await cerrarSesion(page)
  await entrarCliente(page, telefono)
  await page.goto(`/mi-hogar/servicios/${solicitudId}`)
  const qr = page.getByRole('img', { name: /QR/i }).first()
  await expect(qr).toBeVisible({ timeout: 20_000 })
  const s = (await estadoGuardado(page)).solicitudes?.find((x) => x.id === solicitudId)
  const contenido = s?.verificacion.qrToken ? `FIXER:${s.codigo}:${s.verificacion.qrToken}` : null
  if (!contenido) throw new Error('Sin token de QR para la solicitud')
  await expect(qr.locator('path')).toHaveAttribute('d', trazoQr(contenido).d)
  return contenido
}

/**
 * Simula la cámara y el lector de QR del teléfono del personal (Chromium de escritorio no trae
 * `BarcodeDetector`): la cámara entrega cuadros de un canvas y el lector "ve" `contenido`.
 */
export async function simularCamaraQr(page: Page, contenido: string) {
  await page.addInitScript((texto) => {
    class LectorFalso {
      static async getSupportedFormats() {
        return ['qr_code']
      }
      async detect() {
        return [{ rawValue: texto }]
      }
    }
    ;(window as unknown as { BarcodeDetector: unknown }).BarcodeDetector = LectorFalso
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas')
        canvas.width = 64
        canvas.height = 64
        const ctx = canvas.getContext('2d')!
        let n = 0
        setInterval(() => {
          ctx.fillStyle = n++ % 2 ? '#000' : '#fff'
          ctx.fillRect(0, 0, 64, 64)
        }, 50)
        return canvas.captureStream(20)
      }
    }
  }, contenido)
}

export type ModoLlegadaE2E =
  | { tipo: 'codigo'; codigo: string }
  | { tipo: 'qr'; contenido: string }
  | { tipo: 'nadie' }

/** Llegada (código, QR o sin nadie), fotos antes y después, y salida. */
export async function proveedorCompletaServicio(
  page: Page,
  context: BrowserContext,
  llegada: ModoLlegadaE2E,
  opts: { geolocalizacion?: { latitude: number; longitude: number } } = {},
) {
  await context.grantPermissions(['geolocation'])
  if (opts.geolocalizacion) await context.setGeolocation(opts.geolocalizacion)

  if (llegada.tipo === 'qr') await simularCamaraQr(page, llegada.contenido)
  await fijarReloj(page, RELOJ_DIA_SERVICIO)
  await cerrarSesion(page)
  await entrarProveedor(page, TELEFONO_ROSA)
  await page.goto('/proveedor')
  await page.getByRole('link', { name: 'Abrir servicio' }).first().click()

  await subirFotosDelMomento(page.locator('#foto-fachada'))
  if (llegada.tipo === 'codigo') {
    await page.getByRole('radio', { name: /Escribir el código/i }).check({ force: true })
    await page.getByLabel('Código de 4 números', { exact: true }).fill(llegada.codigo)
    await page.getByRole('button', { name: 'Confirmar llegada' }).click()
  } else if (llegada.tipo === 'qr') {
    await page.getByRole('button', { name: 'Escanear el QR' }).click()
  } else {
    await page.getByRole('radio', { name: /No hay nadie en casa/i }).check({ force: true })
    await page.getByRole('button', { name: 'Confirmar llegada' }).click()
  }
  await expect(page.getByText(/Mínimo 3/i)).toBeVisible({ timeout: 20_000 })

  await subirFotosDelMomento(page.locator('#fotos-antes'), 3)
  await page.getByRole('button', { name: 'Subir fotos antes' }).click()
  await expect(page.getByRole('button', { name: 'Agregar fotos después' })).toBeVisible({ timeout: 45_000 })

  // Un servicio dura al menos 3 h: se adelanta el reloj antes de las fotos de después.
  await fijarReloj(page, RELOJ_SALIDA)
  await subirFotosDelMomento(page.locator('#fotos-despues'), 3)
  await page.getByRole('button', { name: 'Agregar fotos después' }).click()
  await expect(page.getByRole('button', { name: 'Marcar salida' })).toBeVisible({ timeout: 45_000 })

  await page.getByRole('button', { name: 'Marcar salida' }).click()
  await expect(page.getByText(/confirmación del cliente/i)).toBeVisible({ timeout: 20_000 })
}

export async function clienteConfirmaYCalifica(page: Page, telefono: string, solicitudId: string) {
  await cerrarSesion(page)
  await entrarCliente(page, telefono)
  await page.goto(`/mi-hogar/servicios/${solicitudId}`)
  await expect(page.getByText(/Rosa|Identidad verificada/i).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Todo bien' }).click()
  await expect(page.getByText(/Confirmaste|cerrada/i).first()).toBeVisible({ timeout: 20_000 })

  // El radio es sr-only dentro de la estrella: se marca sin pasar por el dibujo.
  await page.getByRole('radio', { name: /5 estrellas/i }).check({ force: true })
  await page.getByRole('button', { name: 'Enviar evaluación' }).click()
  await expect(page.getByText('¡Gracias por tu evaluación!')).toBeVisible({ timeout: 20_000 })
}

/** Solicitud → cotización → pago → casa verificada → asignada a Rosa. */
export async function flujoHastaAsignada(
  page: Page,
  cliente: ClienteDemo,
  opts: { quienAbre?: 'yo' | 'nadie' } = {},
) {
  const { id } = await prepararClienteYSolicitud(page, cliente, opts)
  await equipoCotiza(page, id)
  await clienteAceptaYPaga(page, cliente.telefono)
  await equipoVerificaYAsignaRosa(page, id)
  await proveedorSinDireccionAntes(page)
  await proveedorVeDireccionDiaAntes(page)
  return id
}

/** Hasta que el personal marca la salida, con llegada por código de 4 dígitos. */
export async function flujoHastaFinalizada(page: Page, context: BrowserContext, cliente: ClienteDemo) {
  const id = await flujoHastaAsignada(page, cliente)
  const codigo = await codigoLlegadaCliente(page, cliente.telefono, id)
  await proveedorCompletaServicio(page, context, { tipo: 'codigo', codigo })
  return id
}
