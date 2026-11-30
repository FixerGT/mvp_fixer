import { describe, expect, it } from 'vitest'
import { MARCA_OCULTO, ocultarContactos } from './contactos'

const oculta = (texto: string) => ocultarContactos(texto)

describe('ocultarContactos: teléfonos', () => {
  it.each([
    ['Mi número es 5555 1234', 'Mi número es •••'],
    ['llámame al 5555-1234 porfa', 'llámame al ••• porfa'],
    ['55551234', '•••'],
    ['+502 5555 1234', '•••'],
    ['+50255551234', '•••'],
    ['(502) 5555-1234', '•••'],
    ['502 5555.1234', '•••'],
    ['5 5 5 5 1 2 3 4', '•••'],
    ['5555 - 1234', '•••'],
    ['escríbeme 2233-4455 o 5566-7788', 'escríbeme ••• o •••'],
    ['DPI 1234 56789 0101', 'DPI •••'],
  ])('%s', (entrada, esperado) => {
    const r = oculta(entrada)
    expect(r.texto).toBe(esperado)
    expect(r.ocultado).toBe(true)
  })
})

describe('ocultarContactos: correos, redes y enlaces', () => {
  it.each([
    ['rosa.mendez@gmail.com', '•••'],
    ['mi correo: ana_g+fixer@correo.com.gt gracias', 'mi correo: ••• gracias'],
    ['búscame en IG @rosa_limpia', 'búscame en IG •••'],
    ['rosa arroba gmail punto com', '•••'],
    ['https://wa.me/50255551234', '•••'],
    ['wa.me/50255551234', '•••'],
    ['mándame mensaje a t.me/rosa', 'mándame mensaje a •••'],
    ['mira www.ejemplo.com/oferta', 'mira •••'],
    ['http://bit.ly/abc123', '•••'],
    ['entra a ejemplo.com.gt', 'entra a •••'],
    ['facebook.com/rosa.m', '•••'],
  ])('%s', (entrada, esperado) => {
    const r = oculta(entrada)
    expect(r.texto).toBe(esperado)
    expect(r.ocultado).toBe(true)
  })
})

describe('ocultarContactos: lo normal no se toca', () => {
  it.each([
    'Son Q 250 por el horno',
    'Quedó en Q1,500.00 con extras',
    'Entre Q 1,500 y Q 2,000',
    'Q1500 - 2000 según el tamaño',
    'Te cobro Q.350',
    'Llego a las 8:30',
    'de 8:30 a 12:00',
    'El 30/11/2026 a las 9',
    'Nos vemos el 2026-11-30',
    'Es en la 5ta av 12-34, zona 10',
    'Son 3 cuartos y 2 baños',
    'Llego @ 8 aprox',
    'Gracias.Me avisas cuando llegues',
    'ya llegué.Es la casa blanca',
    'Te paso el código FX-0001',
    'Son 2 horas, máximo 3',
    'Apartamento 1203, torre 4',
  ])('%s', (entrada) => {
    const r = oculta(entrada)
    expect(r.texto).toBe(entrada)
    expect(r.ocultado).toBe(false)
  })
})

describe('ocultarContactos: mezcla', () => {
  it('oculta el contacto y deja el monto y la hora', () => {
    const r = oculta('Llego 8:30, son Q 250. Mi cel 5555 1234 o rosa@correo.com')
    expect(r.texto).toBe('Llego 8:30, son Q 250. Mi cel ••• o •••')
    expect(r.ocultado).toBe(true)
  })

  it('usa la marca de tres puntos', () => {
    expect(MARCA_OCULTO).toBe('•••')
  })

  it('el texto vacío queda igual', () => {
    expect(oculta('')).toEqual({ texto: '', ocultado: false })
  })
})
