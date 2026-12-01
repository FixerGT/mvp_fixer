import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { FUENTE_PREGUNTAS, PREGUNTAS_EDGAR, YA_RESUELTO } from './preguntas'

const RAIZ = fileURLToPath(new URL('../../../../../../', import.meta.url))
const documento = readFileSync(`${RAIZ}${FUENTE_PREGUNTAS}`, 'utf8')

/** Secciones (`## N. Título`) con el texto en negritas de cada pregunta numerada. */
function seccionesDelDocumento() {
  const secciones: { titulo: string; preguntas: string[] }[] = []
  for (const linea of documento.split(/\r?\n/)) {
    const titulo = /^## \d+\. (.+)$/.exec(linea)
    if (titulo) {
      secciones.push({ titulo: titulo[1]!.trim(), preguntas: [] })
      continue
    }
    const pregunta = /^\d+\. \*\*(.+?)\*\*/.exec(linea)
    if (pregunta && secciones.length)
      secciones.at(-1)!.preguntas.push(pregunta[1]!.replace(/:\s*$/, '').trim())
  }
  return secciones
}

describe('preguntas para Edgar', () => {
  it('siguen las secciones del documento, en orden', () => {
    expect(PREGUNTAS_EDGAR.map((s) => s.titulo)).toEqual(
      seccionesDelDocumento().map((s) => s.titulo),
    )
  })

  it('cada sección trae las mismas preguntas que el documento, en orden', () => {
    const doc = seccionesDelDocumento()
    PREGUNTAS_EDGAR.forEach((s, i) => {
      const esperadas = doc[i]!.preguntas
      expect(s.preguntas.length, s.titulo).toBe(esperadas.length)
      s.preguntas.forEach((p, j) =>
        expect(p.pregunta.startsWith(esperadas[j]!), p.pregunta).toBe(true),
      )
    })
  })

  it('«Ya resuelto» es la lista final del documento', () => {
    const final = documento.slice(documento.lastIndexOf('**Lo que no necesita a Edgar**'))
    const items = [...final.matchAll(/^- (.+)$/gm)].map((m) => m[1]!.trim())
    expect([...YA_RESUELTO]).toEqual(items)
  })
})
