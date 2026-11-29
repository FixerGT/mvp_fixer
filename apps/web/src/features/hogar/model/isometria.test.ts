import type { Inmueble } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import {
  ALTO_NIVEL_CASA,
  H,
  VIEW_H,
  VIEW_W,
  caja,
  anchoPorM2,
  contarCarasPared,
  contarVentanasPlan,
  cumbreraArribaDeMuros,
  distribuir,
  iso,
  muroDerechoAlEste,
  planHogar,
  prismaTecho,
} from './isometria'
import { CasaIsometrica } from '../components/casa-isometrica'

const inmueble = (p: Partial<Inmueble> & Pick<Inmueble, 'tipo'>): Inmueble => ({
  habitaciones: 3,
  banos: 2,
  niveles: 1,
  mascotas: false,
  notas: '',
  ...p,
})

function dentroDelViewBox(points: string): boolean {
  for (const par of points.split(' ')) {
    if (par.includes(' r')) continue
    const [x, y] = par.split(',').map(Number)
    if (x < -2 || x > VIEW_W + 2 || y < -2 || y > VIEW_H + 2) return false
  }
  return true
}

describe('iso', () => {
  it('proyecta con escala', () => {
    const [px, py] = iso(1, 0, 0, 10)
    expect(px).toBeCloseTo(10 * Math.cos(Math.PI / 6))
    expect(py).toBeCloseTo(10 * Math.sin(Math.PI / 6))
  })
})

describe('distribuir', () => {
  it('reparte ventanas con márgenes', () => {
    expect(distribuir(0, 10, 1)).toEqual([])
    expect(distribuir(1, 10, 1)).toEqual([5])
    expect(distribuir(3, 10, 1)).toHaveLength(3)
  })
})

describe('caja y prismaTecho', () => {
  it('genera tapa y dos muros visibles', () => {
    const caras = caja(4, 3, 2, 8)
    expect(caras.arriba.split(' ')).toHaveLength(4)
    expect(caras.muroFrente.split(' ')).toHaveLength(4)
    expect(caras.muroDerecho.split(' ')).toHaveLength(4)
    const techo = prismaTecho(4, 3, 2, 1.5, 8)
    expect(techo.faldonTrasero).toContain(',')
    expect(techo.hastial.split(' ')).toHaveLength(3)
  })

  it('el muro derecho ancla en x = W', () => {
    const W = 4
    const caras = caja(W, 3, 2, 5)
    const [x0, y0] = caras.muroDerecho.split(' ')[0].split(',').map(Number)
    const esquina = iso(W, 0, 0, 5)
    expect(x0).toBeCloseTo(esquina[0], 0)
    expect(y0).toBeCloseTo(esquina[1], 0)
    expect(iso(0, 3, 0, 5)[0]).not.toBeCloseTo(iso(W, 0, 0, 5)[0], 0)
  })
})

describe('planHogar', () => {
  it('casa: ventanas de habitación = habitaciones (tope 8)', () => {
    for (const hab of [1, 3, 8, 12]) {
      const plan = planHogar(inmueble({ tipo: 'casa', habitaciones: hab, niveles: 1 }))
      const { habitacion } = contarVentanasPlan(plan)
      expect(habitacion).toBe(Math.min(8, Math.max(1, hab)))
    }
  })

  it('casa: ventanas redondas de baño = baños (tope 6)', () => {
    const plan = planHogar(inmueble({ tipo: 'casa', banos: 4 }))
    const { bano } = contarVentanasPlan(plan)
    expect(bano).toBe(4)
    const plan6 = planHogar(inmueble({ tipo: 'casa', banos: 9 }))
    expect(contarVentanasPlan(plan6).bano).toBe(6)
  })

  it('casa de un solo volumen con muros luz y sombra', () => {
    const plan = planHogar(inmueble({ tipo: 'casa', niveles: 3 }))
    const { luz, sombra } = contarCarasPared(plan)
    expect(luz).toBe(1)
    expect(sombra).toBeGreaterThanOrEqual(1)
    expect(plan.poligonos.some((p) => p.fill === H.paredLuz && p.trazo)).toBe(true)
    expect(plan.poligonos.some((p) => p.fill === H.paredSombra && p.trazo)).toBe(true)
  })

  it('césped apenas más grande que la planta', () => {
    const plan = planHogar(inmueble({ tipo: 'casa', niveles: 1 }))
    const base = plan.extras.find((e) => e.tipo === 'base')
    expect(base?.datos.fill).toBe(H.cesped)
    const ancho = (points: string) => {
      let minX = Infinity
      let maxX = -Infinity
      for (const par of points.split(' ')) {
        const x = Number(par.split(',')[0])
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
      }
      return maxX - minX
    }
    const anchoCesped = ancho(base!.datos.points as string)
    const ptsMuros = plan.poligonos
      .filter((p) => p.fill === H.paredLuz || p.fill === H.paredSombra)
      .map((p) => p.points)
      .join(' ')
    const anchoEstructura = ancho(ptsMuros)
    const ratio = anchoCesped / anchoEstructura
    expect(ratio).toBeGreaterThan(1.08)
    expect(ratio).toBeLessThan(1.35)
  })

  it('techo de casa toca el remate de los muros', () => {
    const plan = planHogar(inmueble({ tipo: 'casa', niveles: 1, habitaciones: 3 }))
    expect(cumbreraArribaDeMuros(plan.poligonos)).toBe(true)
    expect(plan.poligonos.some((p) => p.fill === H.techoLuz)).toBe(true)
  })

  it('muro derecho queda al este del centro del viewBox', () => {
    const plan = planHogar(inmueble({ tipo: 'casa', niveles: 1 }))
    const muro = plan.poligonos.find((p) => p.fill === H.paredSombra && p.points.split(' ').length === 4)
    expect(muro).toBeDefined()
    expect(muroDerechoAlEste(muro!.points, VIEW_W / 2)).toBe(true)
  })

  it('ninguna ventana supera la altura del muro', () => {
    for (const niveles of [1, 2, 4]) {
      const plan = planHogar(inmueble({ tipo: 'casa', niveles, habitaciones: 3, banos: 2 }))
      const altoTotal = niveles * ALTO_NIVEL_CASA
      for (const v of plan.ventanas) expect(v.cz).toBeLessThanOrEqual(altoTotal)
    }
  })

  it('mascotas añade casita', () => {
    const plan = planHogar(inmueble({ tipo: 'casa', mascotas: true }))
    expect(plan.extras.some((e) => e.tipo === 'casita')).toBe(true)
  })

  it('m² escala el ancho sin salir del viewBox', () => {
    expect(anchoPorM2(40)).toBeLessThan(anchoPorM2(220))
    expect(anchoPorM2(40)).toBeGreaterThanOrEqual(60)
    expect(anchoPorM2(220)).toBeLessThanOrEqual(110)
    const chico = planHogar(inmueble({ tipo: 'casa' }), 40)
    const grande = planHogar(inmueble({ tipo: 'casa' }), 220)
    for (const p of [...chico.poligonos, ...grande.poligonos]) {
      expect(dentroDelViewBox(p.points)).toBe(true)
    }
  })

  it('todo queda dentro del viewBox', () => {
    const casos: Inmueble[] = [
      inmueble({ tipo: 'casa', habitaciones: 1, niveles: 1 }),
      inmueble({ tipo: 'casa', habitaciones: 3, niveles: 2, mascotas: true }),
      inmueble({ tipo: 'casa', habitaciones: 8, niveles: 4, banos: 3 }),
      inmueble({ tipo: 'apartamento', habitaciones: 3, niveles: 1 }),
      inmueble({ tipo: 'apartamento', habitaciones: 8, banos: 2 }),
    ]
    for (const inv of casos) {
      const plan = planHogar(inv)
      for (const p of plan.poligonos) expect(dentroDelViewBox(p.points)).toBe(true)
      for (const v of plan.ventanas) {
        if (v.tipo === 'bano') {
          const [x, y] = v.points.split(' r')[0].split(',').map(Number)
          expect(x).toBeGreaterThanOrEqual(-2)
          expect(x).toBeLessThanOrEqual(VIEW_W + 2)
          expect(y).toBeGreaterThanOrEqual(-2)
          expect(y).toBeLessThanOrEqual(VIEW_H + 2)
        } else {
          expect(dentroDelViewBox(v.points)).toBe(true)
        }
      }
      if (plan.puerta) expect(dentroDelViewBox(plan.puerta.points)).toBe(true)
    }
  })
})

describe('CasaIsometrica render', () => {
  it('incluye ventanas en el marcado', () => {
    const hab = 3
    const html = renderToStaticMarkup(
      createElement(CasaIsometrica, { inmueble: inmueble({ tipo: 'casa', habitaciones: hab }) }),
    )
    expect(html).toContain('polygon')
    const plan = planHogar(inmueble({ tipo: 'casa', habitaciones: hab }))
    expect(contarVentanasPlan(plan).habitacion).toBe(hab)
    expect(html.split('fill="#FFF0C7"').length - 1).toBeGreaterThanOrEqual(hab)
  })
})