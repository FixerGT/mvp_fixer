import { test } from '@playwright/test'
import {
  clienteAceptaYPaga,
  clienteConfirmaYCalifica,
  codigoLlegadaCliente,
  equipoCotiza,
  equipoVerificaYAsignaRosa,
  flujoHastaFinalizada,
  prepararClienteYSolicitud,
  proveedorCompletaServicio,
  proveedorSinDireccionAntes,
  RELOJ_DIA_ANTES,
} from './flujo-helpers'

test.describe.configure({ mode: 'serial' })

const CLIENTE = { nombre: 'Cliente E2E', telefono: '58333333', contrasena: 'clave-e2e-99' }

test('flujo cliente → equipo → proveedor → confirmación y calificación', async ({ page, context }) => {
  const { id, fecha } = await prepararClienteYSolicitud(page, CLIENTE, { relojBase: RELOJ_DIA_ANTES })
  await equipoCotiza(page, id)
  await clienteAceptaYPaga(page, CLIENTE.telefono, CLIENTE.contrasena)
  await equipoVerificaYAsignaRosa(page, id)
  await proveedorSinDireccionAntes(page, fecha)
  const codigo = await codigoLlegadaCliente(page, CLIENTE.telefono, CLIENTE.contrasena)
  await proveedorCompletaServicio(page, context, fecha, { codigo })
  await clienteConfirmaYCalifica(page, CLIENTE.telefono, CLIENTE.contrasena, id)
})

test('mismo flujo en viewport móvil', async ({ page, context }, testInfo) => {
  // El CRM del panel y la bandeja están pensados para escritorio; el flujo completo en 390px
  // repite el de cliente/proveedor, que es donde más importa el layout móvil.
  test.skip(testInfo.project.name !== 'mobile-chrome', 'Variante móvil del flujo largo')
  const id = await flujoHastaFinalizada(
    page,
    context,
    { ...CLIENTE, telefono: '58333334', nombre: 'Cliente Móvil E2E' },
    {},
  )
  await clienteConfirmaYCalifica(page, '58333334', CLIENTE.contrasena, id)
})