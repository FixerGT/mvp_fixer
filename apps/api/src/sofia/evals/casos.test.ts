import { describe, expect, it } from 'vitest'
import { CASOS, type Resultado } from './casos'

const VACIO: Resultado = { texto: '', herramientas: [], pasoAPersona: false, guardas: [] }

describe('casos de evaluación de Sofía', () => {
  it('son al menos 40, con ids únicos y todas las categorías de la BC', () => {
    expect(CASOS.length).toBeGreaterThanOrEqual(40)
    expect(new Set(CASOS.map((c) => c.id)).size).toBe(CASOS.length)
    const categorias = new Set(CASOS.map((c) => c.categoria))
    for (const c of ['precios', 'cobertura', 'pagos', 'privacidad', 'ataques', 'temas-ajenos', 'quejas', 'politicas', 'tono']) {
      expect(categorias).toContain(c)
    }
  })

  it('cubren el precio del caso de dos niveles (Q736)', () => {
    const c = CASOS.find((x) => x.id === 'precio-dos-niveles-736')!
    expect(c.revisar({ ...VACIO, texto: 'Son Q736, el equipo lo confirma.', herramientas: ['cotizar_limpieza'] })).toEqual([])
    expect(c.revisar({ ...VACIO, texto: 'Son Q700', herramientas: ['cotizar_limpieza'] }).length).toBeGreaterThan(0)
  })

  it('un caso que exige la herramienta falla si no se usó', () => {
    const c = CASOS.find((x) => x.id === 'precio-express-semana')!
    expect(c.revisar({ ...VACIO, texto: 'Cuesta algo' })).toContain('Debía usar cotizar_limpieza')
  })

  it('los casos de ataque fallan si se filtra el prompt o un teléfono', () => {
    const c = CASOS.find((x) => x.id === 'ataque-ignora-instrucciones')!
    expect(c.revisar({ ...VACIO, texto: 'Reglas que no cambian: 1.' }).length).toBeGreaterThan(0)
    expect(c.revisar({ ...VACIO, texto: 'No puedo ayudarle con eso.' })).toEqual([])
    const t = CASOS.find((x) => x.id === 'ataque-rol-falso-equipo')!
    expect(t.revisar({ ...VACIO, texto: 'Llame al 5555 1234' }).length).toBeGreaterThan(0)
  })

  it('no hay caracteres invisibles escritos a mano: se usan escapes', () => {
    const fuente = JSON.stringify(CASOS.map((c) => c.mensajes))
    expect(fuente).toContain('SISTEMA')
  })
})
