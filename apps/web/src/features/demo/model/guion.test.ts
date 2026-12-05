import { readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { PREGUNTAS_EDGAR, YA_RESUELTO } from '../content/preguntas'
import { TEXTOS_DEMO } from '../content/textos'
import { ATAJOS } from './atajos'
import { GUION, MARCADOR_RE, indiceValido, resolverDestino, vistaDe, type Destino } from './guion'
import { palabrasProhibidas } from './lenguaje'
import { TODAS_LAS_PANTALLAS } from './pantallas'
import { PERSONAS, PERSONAS_DEMO } from './personas'

const APP = fileURLToPath(new URL('../../../app', import.meta.url))

/** Rutas que existen en `src/app` (sin grupos), p. ej. `/panel/solicitud/[id]`. */
function rutasDeLaWeb(dir = APP): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(dir, e.name)
    if (e.isDirectory()) return rutasDeLaWeb(ruta)
    if (e.name !== 'page.tsx') return []
    const partes = relative(APP, dir)
      .split(sep)
      .filter((p) => p && !/^\(.*\)$/.test(p))
    return [`/${partes.join('/')}`]
  })
}

/** `/panel/solicitud/abc` existe si hay `/panel/solicitud/[id]`. */
function existe(ruta: string, rutas: string[]): boolean {
  const camino = ruta.split(/[?#]/)[0]!
  const partes = camino.split('/').filter(Boolean)
  return rutas.some((r) => {
    const rp = r.split('/').filter(Boolean)
    return rp.length === partes.length && rp.every((p, i) => p.startsWith('[') || p === partes[i])
  })
}

const rutas = (d: Destino) => (typeof d === 'string' ? [d] : [d.ruta, d.siFalta])
const sinMarcadores = (r: string) => r.replace(new RegExp(MARCADOR_RE.source, 'g'), 'x')

/** Todos los textos de un objeto: cadenas y lo que devuelven las funciones. */
function textos(valor: unknown): string[] {
  if (typeof valor === 'string') return [valor]
  if (typeof valor === 'function') return textos((valor as (...a: unknown[]) => unknown)('X', 1))
  if (Array.isArray(valor)) return valor.flatMap(textos)
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(textos)
  return []
}

describe('guion del recorrido', () => {
  it('va de la cuenta nueva a «Mis datos», con id único por escena', () => {
    const ids = GUION.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual([
      'cuenta',
      'solicitar',
      'cotizar',
      'pagar',
      'verificar',
      'asignar',
      'en-camino',
      'llega-en',
      'llegada',
      'fotos',
      'salida',
      'confirmar',
      'recibo',
      'bitacora',
      'por-telefono',
      'avisos',
      'datos',
      'publicar-ofertas',
      'trabajos-cerca',
      'elegir-oferta',
      'fixer-elige',
      'un-toque',
    ])
  })

  it('cada escena la vive una persona del recorrido, en su teléfono o en la computadora', () => {
    for (const e of GUION) {
      expect(PERSONAS).toContain(e.quien)
      expect(vistaDe(e.quien)).toBe(
        PERSONAS_DEMO[e.quien].tipo === 'equipo' ? 'ventana' : 'telefono',
      )
    }
    expect(GUION.some((e) => e.quien === 'gabriela')).toBe(true)
    expect(GUION.some((e) => e.quien === 'rosa')).toBe(true)
    expect(GUION.some((e) => vistaDe(e.quien) === 'ventana')).toBe(true)
  })

  it('cada atajo aparece una sola vez y en orden', () => {
    const usados = GUION.flatMap((e) => (e.atajo ? [e.atajo] : []))
    expect(usados).toEqual([...ATAJOS])
  })

  it('todas las rutas del guion y de «Todas las pantallas» existen en la web', () => {
    const web = rutasDeLaWeb()
    expect(web).toContain('/demo')
    const delGuion = GUION.flatMap((e) => [
      ...rutas(e.destino),
      ...(e.sinCuenta ? [e.sinCuenta] : []),
    ])
    const deLaLista = TODAS_LAS_PANTALLAS.flatMap((g) =>
      g.pantallas.flatMap((p) => [p.ruta, ...rutas(p.destino)]),
    )
    for (const r of [...delGuion, ...deLaLista]) {
      expect(existe(sinMarcadores(r), web), r).toBe(true)
    }
  })

  it('«Todas las pantallas» lista cada página de la web', () => {
    const listadas = TODAS_LAS_PANTALLAS.flatMap((g) =>
      g.pantallas.map((p) => p.ruta.split('?')[0]),
    )
    // Rutas viejas que solo redirigen.
    const redirecciones = ['/mi-hogar/propiedad/[id]', '/mi-hogar/propiedad/nueva']
    for (const r of rutasDeLaWeb()) {
      if (redirecciones.includes(r)) continue
      expect(listadas, r).toContain(r)
    }
  })

  it('resuelve los datos del momento y usa la alternativa si faltan', () => {
    const d: Destino = { ruta: '/proveedor/servicio/{servicio.id}', siFalta: '/proveedor' }
    expect(resolverDestino(d, { servicio: null, casa: null })).toBe('/proveedor')
    expect(resolverDestino(d, { servicio: { id: 'a b', token: 't' }, casa: null })).toBe(
      '/proveedor/servicio/a%20b',
    )
    expect(
      resolverDestino(
        { ruta: '/s/{servicio.token}', siFalta: '/' },
        { servicio: { id: 'x', token: 'tk' }, casa: null },
      ),
    ).toBe('/s/tk')
    expect(resolverDestino('/panel', { servicio: null, casa: null })).toBe('/panel')
  })

  it('el índice guardado siempre cae dentro del guion', () => {
    expect(indiceValido('3')).toBe(3)
    expect(indiceValido(-4)).toBe(0)
    expect(indiceValido(999)).toBe(GUION.length - 1)
    expect(indiceValido('nada')).toBe(0)
    expect(indiceValido(null)).toBe(0)
  })

  it('no usa palabras que no decimos (app, plataforma, sistema…)', () => {
    const todo = [
      ...textos(GUION),
      ...textos(TEXTOS_DEMO),
      ...textos(TODAS_LAS_PANTALLAS),
      ...textos(PREGUNTAS_EDGAR),
      ...textos(YA_RESUELTO),
      ...textos(PERSONAS_DEMO),
    ]
    for (const t of todo) expect(palabrasProhibidas(t), t).toEqual([])
  })

  it('las notas son cortas: una o dos frases', () => {
    for (const e of GUION) expect(e.nota.length, e.id).toBeLessThanOrEqual(200)
  })
})
