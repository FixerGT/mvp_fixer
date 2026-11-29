import type { Llegada } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { digitosSeparados, horaGuatemala, textoLlegada, vistaLlegada } from './llegada'

const HOY = '2026-11-29'
const CODIGOS = { contenidoQr: 'FIXER:FX-0011:' + 'a'.repeat(32), pin: '0427' }

const llegada = (cambios: Partial<Llegada> = {}): Llegada => ({
  qrToken: '••••',
  pin: '••••',
  intentosFallidos: 0,
  bloqueada: false,
  metodo: null,
  registradaEn: null,
  registradaPor: null,
  motivoManual: null,
  ...cambios,
})

const asignada = {
  estado: 'asignada' as const,
  proveedorId: 'p-rosa',
  llegada: llegada(),
  fecha: HOY,
}

describe('vistaLlegada', () => {
  it('sin personal asignado no muestra nada', () => {
    expect(
      vistaLlegada({ ...asignada, estado: 'confirmada', proveedorId: null }, null, HOY),
    ).toEqual({
      tipo: 'oculta',
    })
  })

  it('el día del servicio muestra el QR y el PIN', () => {
    expect(vistaLlegada(asignada, CODIGOS, HOY)).toEqual({ tipo: 'codigos', codigos: CODIGOS })
    expect(vistaLlegada(asignada, undefined, HOY)).toEqual({ tipo: 'cargando' })
  })

  it('otro día avisa que el código aparece ese día', () => {
    expect(vistaLlegada({ ...asignada, fecha: '2026-12-02' }, null, HOY)).toEqual({
      tipo: 'otro-dia',
    })
  })

  it('si se bloqueó por intentos fallidos lo dice', () => {
    expect(vistaLlegada({ ...asignada, llegada: llegada({ bloqueada: true }) }, null, HOY)).toEqual(
      {
        tipo: 'bloqueada',
      },
    )
  })

  it('con la llegada registrada muestra la hora y cómo se confirmó', () => {
    const v = vistaLlegada(
      {
        ...asignada,
        estado: 'en_curso',
        llegada: llegada({ registradaEn: '2026-11-29T14:07:00.000Z', metodo: 'qr' }),
      },
      null,
      HOY,
    )
    expect(v).toEqual({ tipo: 'registrada', hora: '8:07 a. m.', metodo: 'qr' })
  })
})

describe('textos de llegada', () => {
  it('hora en Guatemala (UTC-6)', () => {
    expect(horaGuatemala('2026-11-29T14:07:00.000Z')).toBe('8:07 a. m.')
    expect(horaGuatemala('2026-11-29T20:30:00.000Z')).toBe('2:30 p. m.')
  })

  it('dice quién llegó y cómo se confirmó', () => {
    expect(textoLlegada('Rosa', '8:07 a. m.', 'qr')).toBe(
      'Rosa llegó a las 8:07 a. m. · confirmado con tu QR',
    )
    expect(textoLlegada('Rosa', '8:07 a. m.', 'manual')).toBe(
      'Rosa llegó a las 8:07 a. m. · confirmado por nuestro equipo',
    )
  })

  it('separa los dígitos del PIN', () => {
    expect(digitosSeparados('0427')).toBe('0 4 2 7')
  })
})
