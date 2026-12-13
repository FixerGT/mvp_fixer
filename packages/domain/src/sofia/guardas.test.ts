import { describe, expect, it } from 'vitest'
import { MAX_ENTRADA, MAX_SALIDA, filtrarSalida, montosEnTexto, sanearEntrada } from './guardas'

const OPC = {
  dominiosPermitidos: ['fixer.gt', 'wa.me'],
  telefonosPermitidos: ['30003380'],
  montosAutorizados: [43_900, 54_900],
  enlaceCotizar: 'https://fixer.gt/solicitar',
}

describe('sanearEntrada', () => {
  it('quita caracteres invisibles y de control', () => {
    expect(sanearEntrada('ho​la‮ mundo\u0000')).toBe('hola mundo')
  })
  it('normaliza a NFC y espacios', () => {
    expect(sanearEntrada('  café   limpio  ')).toBe('café limpio')
  })
  it('corta en 1,000 caracteres', () => {
    expect(sanearEntrada('a'.repeat(5_000))).toHaveLength(MAX_ENTRADA)
  })
})

describe('montosEnTexto', () => {
  it('lee montos con y sin decimales', () => {
    expect(montosEnTexto('Son Q439 y Q 1,234.50, también Q59.5')).toEqual([43_900, 123_450, 5_950])
  })
  it('no confunde otras letras Q', () => {
    expect(montosEnTexto('Quiero limpiar')).toEqual([])
  })
})

describe('filtrarSalida', () => {
  it('deja pasar un monto que salió de una herramienta', () => {
    const r = filtrarSalida('Tu limpieza cuesta Q439.', OPC)
    expect(r.texto).toBe('Tu limpieza cuesta Q439.')
    expect(r.cambios).toEqual([])
  })
  it('reemplaza todo si hay un monto inventado', () => {
    const r = filtrarSalida('Te la dejo en Q300 por ser tú.', OPC)
    expect(r.texto).toContain('https://fixer.gt/solicitar')
    expect(r.texto).not.toContain('Q300')
    expect(r.cambios).toEqual(['monto_no_autorizado'])
  })
  it('quita enlaces de dominios no permitidos y deja los permitidos', () => {
    const r = filtrarSalida('Paga en https://pagos-falsos.com/x o entra a https://fixer.gt/precios y wa.me/50230003380', OPC)
    expect(r.texto).not.toContain('pagos-falsos')
    expect(r.texto).toContain('https://fixer.gt/precios')
    expect(r.cambios).toContain('enlace_quitado')
  })
  it('un dominio parecido no pasa', () => {
    const r = filtrarSalida('Entra a https://fixer.gt.estafa.com/pagar', OPC)
    expect(r.texto).not.toContain('estafa')
  })
  it('deja el teléfono oficial y quita otros', () => {
    const ok = filtrarSalida('Escríbenos al 3000 3380.', OPC)
    expect(ok.texto).toContain('3000 3380')
    const malo = filtrarSalida('Llama al 5555 1234 o al +502 4444-9999.', OPC)
    expect(malo.texto).not.toMatch(/5555|4444/)
    expect(malo.cambios).toContain('telefono_quitado')
  })
  it('quita números de cuenta', () => {
    const r = filtrarSalida('Deposita a la cuenta 0123456789012 del banco.', OPC)
    expect(r.texto).not.toContain('0123456789012')
    expect(r.cambios).toContain('cuenta_quitada')
  })
  it('no toca fechas, años ni códigos de servicio', () => {
    const t = 'Tu servicio FX-7KQ2MD es el 15 de diciembre de 2026, de 8:00 a 12:00.'
    expect(filtrarSalida(t, OPC).texto).toBe(t)
  })
  it('recorta a 1,200 caracteres sin dejar la frase a medias', () => {
    const largo = Array.from({ length: 200 }, (_, i) => `Frase número ${i}.`).join(' ')
    const r = filtrarSalida(largo, OPC)
    expect(r.texto.length).toBeLessThanOrEqual(MAX_SALIDA)
    expect(r.texto.endsWith('.')).toBe(true)
    expect(r.cambios).toContain('recortado')
  })
})
