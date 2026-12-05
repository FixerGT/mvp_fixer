import { describe, expect, it } from 'vitest'
import { crearSemilla, PROVEEDORES_DEMO, USUARIOS_DEMO } from './semilla'

describe('semilla de la demo', () => {
  it('arranca vacía: solo catálogo, equipo y proveedores', () => {
    const s = crearSemilla()
    expect(s.solicitudes).toHaveLength(0)
    expect(s.clientes ?? []).toHaveLength(0)
    expect(s.postulaciones ?? []).toHaveLength(0)
    expect(s.hogares ?? []).toHaveLength(0)
    expect(s.servicios.length).toBeGreaterThan(0)
    expect(s.usuarios).toEqual(USUARIOS_DEMO)
    expect(s.proveedores).toEqual(PROVEEDORES_DEMO)
  })

  it('los proveedores demo tienen teléfono ficticio 5555-01xx', () => {
    for (const p of PROVEEDORES_DEMO) {
      expect(p.telefono).toMatch(/^555501/)
      expect(p.identidadVerificadaEn).toBeTruthy()
    }
  })

  it('el equipo de prueba entra con teléfono ficticio 5555-02xx, sin PIN', () => {
    expect(USUARIOS_DEMO.map((u) => [u.nombre, u.rol, u.telefono])).toEqual([
      ['Andrea Ramírez', 'admin', '55550201'],
      ['Lucía Pérez', 'agente', '55550202'],
    ])
    expect(JSON.stringify(crearSemilla())).not.toMatch(/"pin"|contrasena/i)
  })
})