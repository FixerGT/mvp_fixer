import { describe, expect, it } from 'vitest'
import { CLAVES_RECORRIDO_VISTO } from '@/features/recorrido/model/recorrido'
import {
  LECTURA_MS,
  actuaSolo,
  callarGuia,
  lineaDeToma,
  pasoDeToma,
  type EstadoToma,
} from './toma'

function estado(parcial: Partial<EstadoToma> = {}): EstadoToma {
  return {
    lista: true,
    tieneAtajo: false,
    atajoHecho: false,
    haciendo: false,
    fallo: false,
    lecturaLista: false,
    haySiguiente: true,
    pausada: false,
    ...parcial,
  }
}

describe('paso de la toma', () => {
  it('espera a que la pantalla esté lista', () => {
    expect(pasoDeToma(estado({ lista: false, tieneAtajo: true }))).toBe('esperar')
  })

  it('hace el atajo cuando la pantalla ya está, y no lo repite si ya salió bien', () => {
    expect(pasoDeToma(estado({ tieneAtajo: true }))).toBe('hacer')
    expect(pasoDeToma(estado({ tieneAtajo: true, atajoHecho: true }))).toBe('leer')
  })

  it('mientras el atajo va en camino sigue en hacerlo, sin tratarlo como espera', () => {
    expect(pasoDeToma(estado({ tieneAtajo: true, haciendo: true, lista: false }))).toBe('hacer')
  })

  it('después del atajo, si la pantalla todavía no recargó, espera y no lo vuelve a pedir', () => {
    expect(pasoDeToma(estado({ tieneAtajo: true, atajoHecho: true, lista: false }))).toBe('esperar')
  })

  it('deja leer y solo entonces avanza', () => {
    expect(pasoDeToma(estado({ lecturaLista: false }))).toBe('leer')
    expect(pasoDeToma(estado({ lecturaLista: true }))).toBe('avanzar')
  })

  it('en la última pantalla se queda', () => {
    expect(pasoDeToma(estado({ lecturaLista: true, haySiguiente: false }))).toBe('fin')
  })

  it('la pausa corta la toma, y un atajo fallido no se salta', () => {
    expect(pasoDeToma(estado({ lecturaLista: true, pausada: true }))).toBe('pausa')
    expect(pasoDeToma(estado({ tieneAtajo: true, fallo: true }))).toBe('pausa')
    expect(pasoDeToma(estado({ tieneAtajo: true, fallo: true, lista: false }))).toBe('pausa')
  })

  it('corre sola solo al hacer o al avanzar, y nunca con menos movimiento', () => {
    expect(actuaSolo('hacer', false)).toBe(true)
    expect(actuaSolo('avanzar', false)).toBe(true)
    expect(actuaSolo('leer', false)).toBe(false)
    expect(actuaSolo('esperar', false)).toBe(false)
    expect(actuaSolo('pausa', false)).toBe(false)
    expect(actuaSolo('fin', false)).toBe(false)
    expect(actuaSolo('hacer', true)).toBe(false)
    expect(actuaSolo('avanzar', true)).toBe(false)
  })

  it('deja unos segundos para leer', () => {
    expect(LECTURA_MS).toBeGreaterThanOrEqual(4000)
    expect(LECTURA_MS).toBeLessThanOrEqual(8000)
  })
})

describe('línea de la toma', () => {
  it('dice quién y qué pasa, sin repetir el nombre', () => {
    expect(lineaDeToma('Gabriela', 'Pide una limpieza')).toBe('Gabriela · Pide una limpieza')
    expect(lineaDeToma('Gabriela', 'Gabriela compara y elige')).toBe('Gabriela compara y elige')
    expect(lineaDeToma('Lucía', 'El equipo recibe la solicitud y cotiza')).toBe(
      'Lucía · El equipo recibe la solicitud y cotiza',
    )
  })
})

describe('guía durante la toma', () => {
  it('marca la guía como vista para que no se abra encima', () => {
    const guardado = new Map<string, string>()
    callarGuia({
      setItem: (clave, valor) => {
        guardado.set(clave, valor)
      },
    })
    expect(CLAVES_RECORRIDO_VISTO.length).toBeGreaterThan(0)
    for (const clave of CLAVES_RECORRIDO_VISTO) expect(guardado.get(clave)).toBe('1')
  })
})
