import { SERVICIOS_INICIALES, nuevaSolicitudPorEquipoSchema } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { borradorVacio } from '../../solicitud/model/borrador'
import {
  aEntradaPorEquipo,
  datosDesdeBusqueda,
  normalizarBusquedaCliente,
  pasoAnterior,
  primerPasoConError,
  siguientePaso,
  validarPorEquipo,
} from './flujo'

const CLAVE = '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f'
const HOY = '2026-11-28'

const completo = {
  ...borradorVacio(),
  hogarId: 'h-1',
  items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
  fecha: '2026-11-30',
  turno: 'manana' as const,
  metodoPago: 'efectivo' as const,
}

describe('flujo del equipo', () => {
  it('va de cliente a revisa y vuelve', () => {
    expect(siguientePaso('cliente')).toBe('casa')
    expect(siguientePaso('cuando')).toBe('revisa')
    expect(siguientePaso('revisa')).toBe('revisa')
    expect(pasoAnterior('casa')).toBe('cliente')
    expect(pasoAnterior('cliente')).toBe('cliente')
  })

  it('valida como el asistente del cliente, pero sin la casilla de privacidad', () => {
    expect(validarPorEquipo(completo, CLAVE, HOY, SERVICIOS_INICIALES)).toEqual({})
    const vacio = validarPorEquipo(borradorVacio(), CLAVE, HOY, SERVICIOS_INICIALES)
    expect(vacio).not.toHaveProperty('aceptaPrivacidad')
    expect(primerPasoConError(vacio)).toBe('casa')
    const sinFecha = validarPorEquipo({ ...completo, fecha: '' }, CLAVE, HOY, SERVICIOS_INICIALES)
    expect(primerPasoConError(sinFecha)).toBe('cuando')
  })

  it('arma la entrada a nombre del cliente', () => {
    const entrada = aEntradaPorEquipo(completo, CLAVE, 'c-1')
    expect(entrada).toMatchObject({ clienteId: 'c-1', hogarId: 'h-1' })
    expect(entrada).not.toHaveProperty('aceptaPrivacidad')
    expect(nuevaSolicitudPorEquipoSchema.safeParse(entrada).success).toBe(true)
  })

  it('busca por teléfono con o sin espacios, o por nombre', () => {
    expect(normalizarBusquedaCliente('5555 9876')).toBe('55559876')
    expect(normalizarBusquedaCliente('+502 5555-9876')).toBe('55559876')
    expect(normalizarBusquedaCliente(' Carmen ')).toBe('Carmen')
    expect(datosDesdeBusqueda('5555 9876')).toEqual({ nombre: '', telefono: '55559876' })
    expect(datosDesdeBusqueda('Carmen')).toEqual({ nombre: 'Carmen', telefono: '' })
  })
})
