import { describe, expect, it } from 'vitest'
import { leerConfig } from '../config'
import { destinosDeCorreo, enviadorResend, textoCodigo } from './correo'

const CODIGO = '654321'
const LLAVE = 'llave-de-prueba-no-real'

function pedido(correo: string | null) {
  return {
    tipo: 'cliente' as const,
    telefono: '55551234',
    codigo: CODIGO,
    expiraEn: '2026-12-06T16:00:00.000Z',
    correo,
  }
}

function captura(estado = 200, cuerpo = '{"id":"ok"}') {
  const llamadas: { url: string; init: RequestInit }[] = []
  const fetchImpl: typeof fetch = async (url, init) => {
    llamadas.push({ url: String(url), init: init ?? {} })
    return new Response(cuerpo, { status: estado })
  }
  return { llamadas, fetchImpl }
}

function cuerpoDe(init: RequestInit): { from: string; to: string[]; text: string; subject: string } {
  return JSON.parse(String(init.body))
}

describe('correo de prueba con Resend', () => {
  it('sin llave no llama a Resend', async () => {
    const { llamadas, fetchImpl } = captura()
    const lineas: string[] = []
    await enviadorResend({
      entorno: 'desarrollo',
      apiKey: null,
      correoPrueba: 'yo@ejemplo.test',
      desde: 'Fixer <onboarding@resend.dev>',
      fetch: fetchImpl,
      salida: (l) => lineas.push(l),
    }).enviar(pedido('ana@ejemplo.test'))
    expect(llamadas).toHaveLength(0)
    expect(lineas).toEqual([])
  })

  it('con llave manda el código al correo de la cuenta y, fuera de producción, una copia', async () => {
    const { llamadas, fetchImpl } = captura()
    await enviadorResend({
      entorno: 'piloto',
      apiKey: `  ${LLAVE}  `,
      correoPrueba: 'yo@ejemplo.test',
      desde: 'Fixer <onboarding@resend.dev>',
      fetch: fetchImpl,
    }).enviar(pedido('ana@ejemplo.test'))

    expect(llamadas).toHaveLength(2)
    expect(llamadas[0]!.url).toBe('https://api.resend.com/emails')
    const auth = new Headers(llamadas[0]!.init.headers).get('Authorization')
    expect(auth).toBe(`Bearer ${LLAVE}`)
    const primero = cuerpoDe(llamadas[0]!.init)
    const segundo = cuerpoDe(llamadas[1]!.init)
    expect(primero.to).toEqual(['ana@ejemplo.test'])
    expect(segundo.to).toEqual(['yo@ejemplo.test'])
    expect(primero.text).toContain(CODIGO)
    expect(primero.text).not.toContain('55551234')
    expect(primero.text).not.toMatch(/zona|calle/i)
    expect(primero.subject).toBe('Tu código de Fixer')
  })

  it('en producción no manda la copia de prueba', async () => {
    const { llamadas, fetchImpl } = captura()
    await enviadorResend({
      entorno: 'produccion',
      apiKey: LLAVE,
      correoPrueba: 'yo@ejemplo.test',
      desde: 'Fixer <avisos@fixer.gt>',
      fetch: fetchImpl,
    }).enviar(pedido('ana@ejemplo.test'))
    expect(llamadas).toHaveLength(1)
    expect(cuerpoDe(llamadas[0]!.init).to).toEqual(['ana@ejemplo.test'])
    expect(cuerpoDe(llamadas[0]!.init).from).toBe('Fixer <avisos@fixer.gt>')
  })

  it('en producción, sin correo en la cuenta, no manda nada aunque haya copia', async () => {
    const { llamadas, fetchImpl } = captura()
    await enviadorResend({
      entorno: 'produccion',
      apiKey: LLAVE,
      correoPrueba: 'yo@ejemplo.test',
      desde: 'Fixer <onboarding@resend.dev>',
      fetch: fetchImpl,
    }).enviar(pedido(null))
    expect(llamadas).toHaveLength(0)
  })

  it('la copia sola sirve en desarrollo para probar el mensaje', async () => {
    expect(
      destinosDeCorreo({
        entorno: 'desarrollo',
        correo: null,
        correoPrueba: 'yo@ejemplo.test',
      }),
    ).toEqual(['yo@ejemplo.test'])
    expect(
      destinosDeCorreo({
        entorno: 'desarrollo',
        correo: 'yo@ejemplo.test',
        correoPrueba: 'YO@ejemplo.test',
      }),
    ).toEqual(['yo@ejemplo.test'])
  })

  it('si Resend falla, el error y el registro no llevan el código ni la llave', async () => {
    const { fetchImpl } = captura(422, `rechazado ${CODIGO} ${LLAVE}`)
    const lineas: string[] = []
    const envio = enviadorResend({
      entorno: 'desarrollo',
      apiKey: LLAVE,
      correoPrueba: null,
      desde: 'Fixer <onboarding@resend.dev>',
      fetch: fetchImpl,
      salida: (l) => lineas.push(l),
    }).enviar(pedido('ana@ejemplo.test'))
    await expect(envio).rejects.toThrow(/correo/)
    const texto = lineas.join('\n')
    expect(texto).not.toContain(CODIGO)
    expect(texto).not.toContain(LLAVE)
    expect(texto).not.toContain('ana@ejemplo.test')
    expect(texto).toContain('422')
  })

  it('el texto del código no pide datos de la casa', () => {
    const t = textoCodigo(CODIGO)
    expect(t).toContain('No lo compartas con nadie.')
    expect(t).not.toContain('5555')
  })
})

describe('configuración del correo', () => {
  it('sin llave queda apagado y la copia vacía no estorba', () => {
    const c = leerConfig({ FIXER_CORREO_PRUEBA: '  ', FIXER_RESEND_API_KEY: '' })
    expect(c.correo.apiKey).toBeNull()
    expect(c.correo.prueba).toBeNull()
    expect(c.correo.desde).toBe('Fixer <onboarding@resend.dev>')
  })

  it('guarda la llave y la copia, y rechaza un correo de prueba mal escrito', () => {
    const c = leerConfig({
      FIXER_RESEND_API_KEY: '  re_test  ',
      FIXER_CORREO_PRUEBA: 'yo@ejemplo.test',
      FIXER_CORREO_DESDE: 'Fixer <avisos@fixer.gt>',
    })
    expect(c.correo.apiKey).toBe('re_test')
    expect(c.correo.prueba).toBe('yo@ejemplo.test')
    expect(c.correo.desde).toBe('Fixer <avisos@fixer.gt>')
    expect(() => leerConfig({ FIXER_CORREO_PRUEBA: 'no-es-correo' })).toThrow(/FIXER_CORREO_PRUEBA/)
    expect(() => leerConfig({ FIXER_CORREO_DESDE: 'sin-arroba' })).toThrow(/FIXER_CORREO_DESDE/)
  })
})
