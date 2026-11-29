import { verificacionVacia, type Solicitud } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { comoLlego, digitosSeparados, vistaLlegada } from './llegada'

const codigos = { codigo: '4821', contenidoQr: 'FIXER:FX-0001:0123456789abcdef0123456789abcdef' }
const sol = (estado: Solicitud['estado'], bloqueada = false) =>
  ({ estado, verificacion: { ...verificacionVacia('••••'), bloqueada } }) as Pick<
    Solicitud,
    'estado' | 'verificacion'
  >

describe('llegada para el cliente', () => {
  it('muestra el QR y el código solo cuando el repositorio los entrega', () => {
    expect(vistaLlegada(sol('asignada'), codigos)).toEqual({ tipo: 'codigos', codigos })
    expect(vistaLlegada(sol('asignada'), undefined)).toEqual({ tipo: 'cargando' })
    expect(vistaLlegada(sol('asignada'), null)).toEqual({ tipo: 'otro-dia' })
  })

  it('no los muestra fuera de "asignada" ni con el código bloqueado', () => {
    expect(vistaLlegada(sol('confirmada'), codigos)).toEqual({ tipo: 'oculta' })
    expect(vistaLlegada(sol('en_curso'), codigos)).toEqual({ tipo: 'oculta' })
    expect(vistaLlegada(sol('asignada', true), codigos)).toEqual({ tipo: 'bloqueada' })
  })

  it('dice cada dígito por separado y cómo se confirmó', () => {
    expect(digitosSeparados('4821')).toBe('4 8 2 1')
    expect(comoLlego('qr', 'correcto')).toContain('QR')
    expect(comoLlego(undefined, 'sin_codigo')).toContain('sin nadie')
  })
})
