import { describe, expect, it } from 'vitest'
import { formatoQ } from '../util/dinero'
import { TARIFARIO_VIGENTE } from '../catalogo/tarifario'
import { POLITICAS_CLIENTE } from '../config/politicas'
import { preguntasFrecuentes } from './contenido'
import { generarLlmsFullTxt, generarLlmsTxt } from './generar'

describe('conocimiento público', () => {
  it('llms.txt trae el precio de cada paquete tal como está en el tarifario', () => {
    const txt = generarLlmsTxt('https://fixer.gt', TARIFARIO_VIGENTE)
    for (const p of TARIFARIO_VIGENTE.paquetes) {
      expect(txt).toContain(`${p.nombre} ${formatoQ(p.precio.semana)}`)
    }
  })
  it('llms-full.txt incluye los precios de domingo y de los adicionales', () => {
    const txt = generarLlmsFullTxt('https://fixer.gt', TARIFARIO_VIGENTE, POLITICAS_CLIENTE)
    for (const p of TARIFARIO_VIGENTE.paquetes) expect(txt).toContain(formatoQ(p.precio.domingo))
    for (const a of TARIFARIO_VIGENTE.adicionales) expect(txt).toContain(formatoQ(a.precio.semana))
  })
  it('las preguntas hablan de tú y no usan palabras prohibidas al cliente', () => {
    const texto = preguntasFrecuentes(TARIFARIO_VIGENTE, POLITICAS_CLIENTE)
      .map((p) => `${p.pregunta} ${p.respuesta}`)
      .join(' ')
      .toLowerCase()
    for (const mala of ['plataforma', ' app ', 'crm', 'pedí', 'sumá']) {
      expect(texto).not.toContain(mala)
    }
  })
})

describe('preciosPublicados', () => {
  it('incluye cada precio publicado y ningún total armado', async () => {
    const { preciosPublicados } = await import('./generar')
    const { TARIFARIO_VIGENTE } = await import('../catalogo/tarifario')
    const montos = preciosPublicados(TARIFARIO_VIGENTE)
    for (const p of TARIFARIO_VIGENTE.paquetes) {
      expect(montos).toContain(p.precio.semana)
      expect(montos).toContain(p.precio.domingo)
    }
    expect(montos).toContain(TARIFARIO_VIGENTE.horaExtraCentavos.semana)
    // Q736 (dos niveles con patio) es un total calculado: no es un precio publicado.
    expect(montos).not.toContain(73_600)
  })
})
