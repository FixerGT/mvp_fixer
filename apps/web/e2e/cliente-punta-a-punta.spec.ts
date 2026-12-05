import { test } from '@playwright/test'
import {
  clienteConfirmaYCalifica,
  codigoLlegadaCliente,
  contenidoQrCliente,
  flujoHastaAsignada,
  proveedorCompletaServicio,
} from './flujo-helpers'

test.describe.configure({ mode: 'serial' })

const CLIENTE = { nombre: 'Cliente E2E', telefono: '58333333' }

test('flujo cliente → equipo → proveedor → confirmación y calificación', async ({ page, context }, testInfo) => {
  // Llegada con el código de 4 dígitos. En 390 px corre la variante de abajo (mismo recorrido,
  // llegada con QR) para no repetir el flujo dos veces en el mismo proyecto.
  test.skip(testInfo.project.name === 'mobile-chrome', 'En móvil corre la variante con QR')
  const id = await flujoHastaAsignada(page, CLIENTE)
  const codigo = await codigoLlegadaCliente(page, CLIENTE.telefono, id)
  await proveedorCompletaServicio(page, context, { tipo: 'codigo', codigo })
  await clienteConfirmaYCalifica(page, CLIENTE.telefono, id)
})

test('mismo flujo en viewport móvil, con llegada por QR', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chrome', 'Variante móvil del flujo largo')
  const cliente = { nombre: 'Cliente Móvil E2E', telefono: '58333334' }
  const id = await flujoHastaAsignada(page, cliente)
  const contenido = await contenidoQrCliente(page, cliente.telefono, id)
  await proveedorCompletaServicio(page, context, { tipo: 'qr', contenido })
  await clienteConfirmaYCalifica(page, cliente.telefono, id)
})
