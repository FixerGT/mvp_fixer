import type { Conversacion } from '@fixer/data'
import type { Mensaje } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import {
  enterEnvia,
  esPropio,
  etiquetaAutor,
  etiquetaCampo,
  textoEstado,
  tituloChat,
} from './chat'

const participantes = { cliente: 'Gabriela', personal: 'Rosa' }

const m = (rol: Mensaje['autor']['rol'], id: string, nombre: string): Mensaje => ({
  id: 'm',
  solicitudId: 's',
  proveedorId: 'p-rosa',
  autor: { rol, id, nombre },
  texto: 'hola',
  ocultado: false,
  enviadoEn: '2026-11-29T18:00:00.000Z',
  leidoPor: [],
})

const conv = (rol: Conversacion['rol'], situacion: Conversacion['situacion'] = { estado: 'abierto', abiertoEn: 'x', cierraEn: null }) => ({
  rol,
  participantes,
  situacion,
})

describe('chat: títulos y estados', () => {
  it('cada quien le escribe a la otra parte por su nombre de pila', () => {
    expect(tituloChat(conv('cliente'))).toBe('Escríbele a Rosa')
    expect(tituloChat(conv('personal'))).toBe('Escríbele a Gabriela')
    expect(tituloChat(conv('equipo'))).toBe('Mensajes del servicio')
    expect(tituloChat({ rol: 'cliente', participantes: { cliente: 'Gabriela', personal: null } })).toBe('Mensajes')
    expect(etiquetaCampo(conv('cliente'))).toBe('Mensaje para Rosa')
    expect(etiquetaCampo(conv('equipo'))).toBe('Escribir como Equipo Fixer')
  })

  it('estados: sin asignar, cerrado y abierto con hora de cierre en Guatemala', () => {
    expect(textoEstado(conv('cliente', { estado: 'sin_asignar', abiertoEn: null, cierraEn: null }))).toBe(
      'Podrás escribirle cuando asignemos a alguien.',
    )
    expect(textoEstado(conv('cliente', { estado: 'cerrado', abiertoEn: 'x', cierraEn: 'y' }))).toBe(
      'La conversación se cerró. Si algo salió mal, repórtalo desde tu servicio.',
    )
    expect(textoEstado(conv('cliente'))).toBeNull()
    // 1 dic 18:30 UTC = 12:30 p. m. en Guatemala.
    expect(textoEstado(conv('cliente', { estado: 'abierto', abiertoEn: 'x', cierraEn: '2026-12-01T18:30:00.000Z' }))).toMatch(
      /^Abierta hasta el 1 dic.*12:30/,
    )
  })

  it('no usa palabras técnicas ni voseo', () => {
    const textos = [
      textoEstado(conv('cliente', { estado: 'sin_asignar', abiertoEn: null, cierraEn: null })),
      textoEstado(conv('personal', { estado: 'cerrado', abiertoEn: 'x', cierraEn: 'y' })),
      textoEstado(conv('equipo', { estado: 'cerrado', abiertoEn: 'x', cierraEn: 'y' })),
    ].join(' ')
    expect(textos).not.toMatch(/\b(app|plataforma|programa|sistema|CRM)\b/i)
  })
})

describe('chat: autores', () => {
  it('lo propio dice «Tú»; el equipo ve el rol de cada parte', () => {
    expect(etiquetaAutor(m('cliente', 'c1', 'Gabriela'), conv('cliente'), 'c1')).toBe('Tú')
    expect(etiquetaAutor(m('personal', 'p-rosa', 'Rosa'), conv('cliente'), 'c1')).toBe('Rosa')
    expect(etiquetaAutor(m('equipo', 'u-1', 'Equipo Fixer'), conv('cliente'), 'c1')).toBe('Equipo Fixer')
    expect(etiquetaAutor(m('cliente', 'c1', 'Gabriela'), conv('equipo'), 'u-2')).toBe('Gabriela · Cliente')
    expect(etiquetaAutor(m('personal', 'p-rosa', 'Rosa'), conv('equipo'), 'u-2')).toBe('Rosa · Personal')
    expect(etiquetaAutor(m('equipo', 'u-1', 'Equipo Fixer'), conv('equipo'), 'u-2')).toBe('Equipo Fixer')
  })

  it('para el equipo, lo que escribió cualquiera del equipo es propio', () => {
    expect(esPropio(m('equipo', 'u-1', 'Equipo Fixer'), conv('equipo'), 'u-2')).toBe(true)
    expect(esPropio(m('cliente', 'c2', 'Otra'), conv('cliente'), 'c1')).toBe(false)
  })
})

describe('chat: teclado', () => {
  it('Enter envía y Shift+Enter hace salto de línea', () => {
    expect(enterEnvia({ key: 'Enter', shiftKey: false })).toBe(true)
    expect(enterEnvia({ key: 'Enter', shiftKey: true })).toBe(false)
    expect(enterEnvia({ key: 'Enter', shiftKey: false, isComposing: true })).toBe(false)
    expect(enterEnvia({ key: 'a', shiftKey: false })).toBe(false)
  })
})
