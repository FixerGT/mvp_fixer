import { FIXO_CONFIG } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { DECISIONES_EDGAR, YA_RESUELTO } from '../content/decisiones'
import { TEXTOS_DEMO } from '../content/textos'
import {
  ATAJOS,
  GUION,
  MARCADOR_RE,
  MARCOS,
  indiceValido,
  resolverDestino,
  type Destino,
} from './guion'
import { palabrasProhibidas } from './lenguaje'

const rutas = (d: Destino) => (typeof d === 'string' ? [d] : [d.ruta, d.siFalta])
const tieneMarcador = (r: string) => new RegExp(MARCADOR_RE.source).test(r)

/** Todos los textos de un objeto: cadenas y lo que devuelven las funciones. */
function textos(valor: unknown): string[] {
  if (typeof valor === 'string') return [valor]
  if (typeof valor === 'function') return textos((valor as (...a: unknown[]) => unknown)('X', 1))
  if (Array.isArray(valor)) return valor.flatMap(textos)
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(textos)
  return []
}

describe('guion del recorrido', () => {
  it('tiene doce pasos con id único', () => {
    expect(GUION).toHaveLength(12)
    expect(new Set(GUION.map((p) => p.id)).size).toBe(GUION.length)
  })

  it('cada paso define los tres marcos, uno resaltado y un atajo válido', () => {
    for (const p of GUION) {
      expect(Object.keys(p.destinos).sort()).toEqual([...MARCOS].sort())
      expect(MARCOS).toContain(p.resaltado)
      if (p.atajo) expect(ATAJOS).toContain(p.atajo)
    }
  })

  it('todas las rutas son internas', () => {
    for (const p of GUION)
      for (const d of Object.values(p.destinos))
        for (const r of rutas(d)) {
          expect(r, p.id).toMatch(/^\/(?!\/)/)
          expect(r, p.id).not.toMatch(/:\/\/|\\|\s/)
        }
  })

  it('los datos del momento solo van en rutas con respaldo', () => {
    for (const p of GUION)
      for (const d of Object.values(p.destinos)) {
        if (typeof d === 'string') expect(tieneMarcador(d), d).toBe(false)
        else {
          expect(tieneMarcador(d.ruta), d.ruta).toBe(true)
          expect(tieneMarcador(d.siFalta), d.siFalta).toBe(false)
          // Sin marcadores desconocidos: después de quitar los válidos no queda ninguna llave.
          expect(d.ruta.replace(new RegExp(MARCADOR_RE.source, 'g'), 'x')).not.toMatch(/[{}]/)
        }
      }
  })

  it('cada nota es corta: una o dos frases', () => {
    for (const p of GUION) {
      expect(p.titulo.length, p.id).toBeGreaterThan(5)
      expect(p.titulo.length, p.id).toBeLessThanOrEqual(60)
      const frases = p.nota.split(/[.!?](?:\s|$)/).filter((f) => f.trim())
      expect(frases.length, p.id).toBeGreaterThanOrEqual(1)
      expect(frases.length, p.id).toBeLessThanOrEqual(2)
      expect(p.nota.length, p.id).toBeLessThanOrEqual(200)
    }
  })

  it('no usa palabras prohibidas en títulos ni notas', () => {
    for (const p of GUION) {
      expect(palabrasProhibidas(p.titulo), p.id).toEqual([])
      expect(palabrasProhibidas(p.nota), p.id).toEqual([])
    }
  })

  it('no usa palabras prohibidas en los textos ni en las decisiones', () => {
    const todo = [
      ...textos(TEXTOS_DEMO),
      ...YA_RESUELTO,
      ...DECISIONES_EDGAR.flatMap((d) => [
        ...textos({ ...d, enDemo: null }),
        d.enDemo(FIXO_CONFIG),
      ]),
    ]
    expect(todo.length).toBeGreaterThan(50)
    for (const t of todo) expect(palabrasProhibidas(t), t).toEqual([])
  })

  it('nunca usa voseo en lo que se lee', () => {
    const voseo = /\b(pedí|sumá|mirá|tocá|elegí|escribí|probá|hacé|tenés|podés|querés|sabés)\b/i
    for (const p of GUION) expect(`${p.titulo} ${p.nota}`).not.toMatch(voseo)
    for (const t of textos(TEXTOS_DEMO)) expect(t).not.toMatch(voseo)
  })
})

describe('detector de palabras prohibidas', () => {
  it('encuentra palabras completas sin importar mayúsculas', () => {
    expect(palabrasProhibidas('Abre la App')).toEqual(['app'])
    expect(palabrasProhibidas('Nuestro SISTEMA y el CRM')).toEqual(['sistema', 'crm'])
    expect(palabrasProhibidas('la aplicación')).toEqual(['aplicación'])
  })

  it('no confunde palabras parecidas', () => {
    expect(palabrasProhibidas('Programación, aplicar, sistemático, approve')).toEqual([])
  })
})

describe('resolverDestino', () => {
  const ctx = { nueva: { id: 'sol-12', token: 'abc' }, hoy: { id: 'sol-11', token: 'xyz' } }

  it('llena los datos del momento', () => {
    expect(resolverDestino({ ruta: '/s/{nueva.token}', siFalta: '/mi' }, ctx)).toBe('/s/abc')
    expect(resolverDestino({ ruta: '/panel/solicitud/{hoy.id}', siFalta: '/panel' }, ctx)).toBe(
      '/panel/solicitud/sol-11',
    )
    expect(resolverDestino('/panel/bitacora', ctx)).toBe('/panel/bitacora')
  })

  it('usa el respaldo si el dato no existe', () => {
    expect(
      resolverDestino(
        { ruta: '/s/{nueva.token}', siFalta: '/solicitar' },
        { nueva: null, hoy: null },
      ),
    ).toBe('/solicitar')
  })

  it('escapa lo que viene de los datos', () => {
    const raro = { nueva: { id: 'a/b', token: '../x' }, hoy: null }
    expect(resolverDestino({ ruta: '/s/{nueva.token}', siFalta: '/mi' }, raro)).toBe('/s/..%2Fx')
  })
})

describe('indiceValido', () => {
  it('acepta solo índices dentro del guion', () => {
    expect(indiceValido('3')).toBe(3)
    expect(indiceValido(null)).toBe(0)
    expect(indiceValido('abc')).toBe(0)
    expect(indiceValido('-4')).toBe(0)
    expect(indiceValido('99')).toBe(GUION.length - 1)
  })
})
