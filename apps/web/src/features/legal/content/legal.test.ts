import { CORREO_ATENCION, POLITICAS_CLIENTE, VERSION_TERMINOS, formatoQ } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { PRIVACIDAD_FIXER } from './privacidad'
import { TERMINOS_FIXER } from './terminos'
import type { DocumentoLegal } from './tipos'

const texto = (d: DocumentoLegal) =>
  [d.titulo, d.fechaActualizacion, d.introduccion ?? '', ...d.secciones.flatMap((s) => [s.titulo, ...s.bloques.flatMap((b) => (b.tipo === 'p' ? [b.texto] : b.items))])].join('\n')

const T = texto(TERMINOS_FIXER)
const P = texto(PRIVACIDAD_FIXER)

describe('textos legales', () => {
  it('no usan las palabras que no se le dicen al cliente', () => {
    for (const doc of [T, P]) expect(doc).not.toMatch(/\b(app|plataforma|programa|sistema|crm)\b/i)
  })

  it('llevan la versión vigente y el contacto oficial, sin correos personales', () => {
    for (const doc of [T, P]) {
      expect(doc).toContain(VERSION_TERMINOS)
      expect(doc).toContain(CORREO_ATENCION)
      expect(doc).not.toMatch(/gmail|hotmail|yahoo/i)
    }
  })

  it('hablan de pago solo con tarjeta y no aceptan transferencia ni efectivo', () => {
    expect(T).toMatch(/Solo se paga con tarjeta/)
    expect(T).toMatch(/No recibimos transferencias, depósitos ni efectivo/)
    expect(T).not.toMatch(/pago (se realiza )?por transferencia|cuenta bancaria|comprobante de pago/i)
    expect(P).not.toMatch(/transferencia/i)
  })

  it('los plazos y montos salen de las políticas, no de números escritos a mano', () => {
    const g = POLITICAS_CLIENTE.garantia
    expect(T).toContain(`${POLITICAS_CLIENTE.cancelacion.horasSinCargo} horas o más de aviso`)
    expect(T).toContain(formatoQ(g.topeDanosCentavos))
    expect(T).toContain(`${g.horasVentana} horas`)
    expect(T).toContain(`${g.diasHabilesResolucion} días hábiles`)
  })

  it('no quedan marcas a medias: lo abierto dice «Pendiente de confirmar con FIXER»', () => {
    for (const doc of [T, P]) {
      expect(doc).not.toMatch(/\[[^\]]*(confirmar|definir|revisar)[^\]]*\]/i)
    }
    // Lo que sigue abierto: cuál regla manda (retracto), alcance de responsabilidad, tribunales y plazo de conservación.
    expect((T.match(/Pendiente de confirmar con FIXER/g) ?? []).length).toBe(3)
    expect((P.match(/Pendiente de confirmar con FIXER/g) ?? []).length).toBe(1)
  })

  it('la privacidad dice lo mismo que «Mis datos»: sale del mismo inventario', async () => {
    const { INVENTARIO_DATOS } = await import('@fixer/domain')
    for (const d of INVENTARIO_DATOS) expect(P).toContain(d.dato)
  })

  it('no le pide el DPI al cliente ni guarda datos de tarjeta', () => {
    expect(P).toMatch(/No guardamos los datos de tu tarjeta/)
    expect(P).not.toMatch(/DPI de la persona titular/i)
  })
})
