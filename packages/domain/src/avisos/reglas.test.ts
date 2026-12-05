import { describe, expect, it } from 'vitest'
import type { Solicitud } from '../solicitud/tipos'
import { avisoCodigoAcceso, avisosDeAccion, telefonoOcultoAviso } from './reglas'

const s = {
  id: 's1',
  codigo: 'FX-0001',
  clienteId: 'c1',
  proveedorId: 'p-rosa',
  fecha: '2026-11-30',
} as Solicitud

describe('avisos', () => {
  it('cotizar avisa al cliente, sin montos', () => {
    const [a, ...resto] = avisosDeAccion('cotizar', s, s, null)
    expect(resto).toHaveLength(0)
    expect(a?.tipo).toBe('cotizacion_lista')
    expect(a?.destino).toEqual({ tipo: 'cliente', id: 'c1' })
    expect(a?.texto).toContain('FX-0001')
    expect(a?.texto).not.toMatch(/Q\s?\d/)
    expect(a?.enlace).toBe('/mi-hogar/servicios/s1')
  })

  it('asignar avisa al cliente (nombre de pila) y a la persona asignada', () => {
    const antes = { ...s, proveedorId: null }
    const avisos = avisosDeAccion('asignar', antes, s, 'Rosa Méndez')
    expect(avisos.map((a) => a.tipo)).toEqual(['persona_asignada', 'servicio_nuevo'])
    expect(avisos[0]?.texto).toMatch(/^Rosa va a atender/)
    expect(avisos[0]?.texto).not.toContain('Méndez')
    expect(avisos[1]?.destino).toEqual({ tipo: 'proveedor', id: 'p-rosa' })
    // Volver a asignar a la misma persona no repite avisos.
    expect(avisosDeAccion('asignar', s, s, 'Rosa Méndez')).toEqual([])
  })

  it('en camino y «¿todo bien?» van al cliente; otras acciones no avisan', () => {
    expect(avisosDeAccion('marcar_en_camino', s, s, 'Rosa Méndez')[0]?.texto).toMatch(
      /^Rosa va en camino/,
    )
    expect(avisosDeAccion('registrar_salida', s, s, null)[0]?.tipo).toBe('todo_bien')
    expect(avisosDeAccion('verificar_comprobante', s, s, null)).toEqual([])
  })

  it('el código de acceso nunca va en el texto', () => {
    const a = avisoCodigoAcceso('55551234')
    expect(a.texto).not.toMatch(/\d{6}/)
    expect(a.destino).toEqual({ tipo: 'telefono', telefono: '55551234' })
    expect(telefonoOcultoAviso('55551234')).toBe('••••••34')
  })
})
