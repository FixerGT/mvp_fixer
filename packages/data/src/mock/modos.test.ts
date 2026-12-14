import { FIXO_CONFIG, sumarHoras, type Actor, type FixoConfig, type Hogar } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

// Sábado 28, 10:00 en Guatemala; el servicio es el lunes 30.
const AHORA = '2026-11-28T16:00:00.000Z'
const FECHA = '2026-11-30'

const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía' }
const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa' }
const carmen: Actor = { tipo: 'proveedor', id: 'p-carmen', nombre: 'Carmen' }
const marta: Actor = { tipo: 'proveedor', id: 'p-marta', nombre: 'Marta' }
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const archivo = { nombre: 'b.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }

const casa: Hogar = {
  id: 'h1',
  clienteId: 'c1',
  alias: 'Casa',
  tipo: 'casa',
  habitaciones: 2,
  banos: 1,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'guatemala', zona: 10 },
  privado: {
    direccion: '5a avenida 3-20',
    referencias: 'Portón verde',
    acceso: { tipo: 'directo', instrucciones: '' },
    coordenadas: null,
    personasDeConfianza: [],
  },
  archivada: false,
  creadaEn: AHORA,
  actualizadaEn: AHORA,
}

/** «Con ofertas» está apagado por defecto (la BC fija el precio): estas pruebas lo encienden. */
const CON_OFERTAS: FixoConfig = { ...FIXO_CONFIG, modos: { ...FIXO_CONFIG.modos, disponibles: ['rapido', 'ofertas'] } }

function mundo(config: FixoConfig = CON_OFERTAS) {
  let ahora = AHORA
  const semilla = crearSemilla()
  semilla.clientes = [{ id: 'c1', nombre: 'Ana', telefono: '55551234', correo: null }]
  semilla.hogares = [casa]
  let n = 0
  const r = new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => semilla,
    reloj: () => ahora,
    config,
    generarId: () => `id-${++n}`,
  })
  return { r, mover: (iso: string) => (ahora = iso) }
}

async function pedir(r: MockRepository, extra: Record<string, unknown> = {}) {
  const c = await r.crearSolicitud(
    {
      idempotencyKey: crypto.randomUUID(),
      hogarId: 'h1',
      items: [{ servicioId: 'express', cantidad: 1 }],
      fecha: FECHA,
      turno: 'manana',
      metodoPago: 'tarjeta',
      aceptaPrivacidad: true,
      ...extra,
    },
    cliente,
  )
  if (!c.ok) throw new Error(c.error.mensaje)
  return c.valor
}

async function ok<T>(p: Promise<{ ok: true; valor: T } | { ok: false; error: { mensaje: string } }>) {
  const r = await p
  if (!r.ok) throw new Error(r.error.mensaje)
  return r.valor
}

describe('«Fixer elige» en el mock', () => {
  async function pagada(r: MockRepository, favorita?: string) {
    const s = await pedir(r, favorita ? { personaPreferidaId: favorita } : {})
    await r.verificarHogar('h1', { metodo: 'llamada', nota: '' }, agente)
    await ok(r.ejecutar(s.id, { tipo: 'cotizar', montoCentavos: 350_00, detalle: 'Limpieza básica' }, agente))
    await ok(r.ejecutar(s.id, { tipo: 'aceptar_cotizacion', version: 1 }, cliente))
    await ok(r.ejecutar(s.id, { tipo: 'subir_comprobante', archivo }, cliente))
    await ok(r.ejecutar(s.id, { tipo: 'verificar_comprobante' }, agente))
    return s.id
  }

  it('el equipo ve las candidatas en orden (favorita primero) y le ofrece; ella rechaza y pasa a la siguiente', async () => {
    const { r } = mundo()
    const id = await pagada(r, 'p-rosa')
    const candidatas = await ok(r.candidatasParaOfrecer(id, agente))
    expect(candidatas.map((c) => c.perfil.nombrePila)).toEqual(['Rosa', 'Carmen', 'Ana', 'Cuenta'])
    expect(candidatas[0]).toMatchObject({ favorita: true, perfil: { reputacion: { promedio: 4.8 } } })
    expect((await r.candidatasParaOfrecer(id, cliente)).ok).toBe(false)

    await ok(r.ejecutar(id, { tipo: 'ofrecer_servicio' }, agente))
    const ofrecidos = await r.listarOfrecimientos(rosa)
    expect(ofrecidos).toHaveLength(1)
    expect(JSON.stringify(ofrecidos)).not.toMatch(/5a avenida|Portón|c1|55551234/)
    expect(ofrecidos[0]?.ofrecimiento?.montoCentavos).toBe(350_00)
    expect(await r.listarOfrecimientos(carmen)).toHaveLength(0)

    expect(await ok(r.responderOfrecimiento(id, { acepta: false, motivo: 'No llego a tiempo' }, rosa))).toEqual({
      asignada: false,
    })
    expect(await r.listarOfrecimientos(carmen)).toHaveLength(1)
    expect(await ok(r.responderOfrecimiento(id, { acepta: true }, carmen))).toEqual({ asignada: true })
    const s = await r.obtenerSolicitud(id)
    expect(s).toMatchObject({ estado: 'asignada', proveedorId: 'p-carmen' })
    // El personal solo responde como personal.
    expect((await r.responderOfrecimiento(id, { acepta: true }, cliente)).ok).toBe(false)
  })

  it('si no responde a tiempo, al leer pasa a la siguiente', async () => {
    const { r, mover } = mundo()
    const id = await pagada(r)
    await ok(r.ejecutar(id, { tipo: 'ofrecer_servicio', proveedorId: 'p-ana' }, agente))
    mover(sumarHoras(AHORA, 2))
    const s = await r.obtenerSolicitud(id)
    expect(s?.ofrecimientos?.[0]).toMatchObject({ proveedorId: 'p-ana', resultado: 'vencido' })
    expect(s?.ofrecimiento?.proveedorId).toBe('p-carmen')
    const eventos = await r.bitacora({ entidadId: id })
    expect(eventos.map((e) => e.accion)).toContain('ofrecimiento_vencido')
  })

  it('con ofrecerAutomatico, se ofrece solo en cuanto el pago y la casa están verificados', async () => {
    const config: FixoConfig = {
      ...FIXO_CONFIG,
      modos: { ...FIXO_CONFIG.modos, rapido: { ...FIXO_CONFIG.modos.rapido, ofrecerAutomatico: true } },
    }
    const { r } = mundo(config)
    const id = await pagada(r, 'p-rosa')
    expect((await r.obtenerSolicitud(id))?.ofrecimiento?.proveedorId).toBe('p-rosa')
  })

  it('el cliente ve la calificación de quien llega', async () => {
    const { r } = mundo()
    const [perfil] = await r.perfilesPersonal(['p-carmen'])
    expect(perfil).toMatchObject({ nombrePila: 'Carmen', reputacion: { promedio: 4.9, serviciosHechos: 41 } })
    expect(JSON.stringify(perfil)).not.toContain('5555')
  })
})

describe('«Con ofertas» en el mock', () => {
  it('publica → dos personas ofertan → el cliente elige → se asigna al verificar pago y casa', async () => {
    const { r } = mundo()
    const s = await pedir(r, { modo: 'ofertas', precioSugeridoCentavos: 300_00 })
    expect(s.modo).toBe('ofertas')

    // Rosa y Carmen atienden Guatemala; Marta no.
    expect(await r.listarTrabajosCerca(marta)).toHaveLength(0)
    const cerca = await r.listarTrabajosCerca(rosa)
    expect(cerca).toHaveLength(1)
    expect(JSON.stringify(cerca)).not.toMatch(/5a avenida|Portón|c1|55551234/)

    await ok(r.ofertar(s.id, { montoCentavos: 320_00, comentario: 'Llevo productos' }, rosa))
    const deCarmen = await ok(r.ofertar(s.id, { montoCentavos: 280_00 }, carmen))
    expect(deCarmen.misOfertas).toHaveLength(1)
    expect((await r.ofertar(s.id, { montoCentavos: 280_00 }, cliente)).ok).toBe(false)

    const ofertas = await ok(r.listarOfertas(s.id, cliente))
    expect(ofertas.map((o) => [o.perfil.nombrePila, o.montoCentavos])).toEqual([
      ['Carmen', 280_00],
      ['Rosa', 320_00],
    ])
    expect((await r.listarOfertas(s.id, { ...cliente, id: 'otro' })).ok).toBe(false)

    const carmenOferta = ofertas[0]!.id
    await ok(r.ejecutar(s.id, { tipo: 'elegir_oferta', ofertaId: carmenOferta }, cliente))
    await ok(r.ejecutar(s.id, { tipo: 'subir_comprobante', archivo }, cliente))
    await ok(r.ejecutar(s.id, { tipo: 'verificar_comprobante' }, agente))
    // Falta la casa: todavía no se asigna.
    expect((await r.obtenerSolicitud(s.id))?.estado).toBe('confirmada')
    await r.verificarHogar('h1', { metodo: 'llamada', nota: '' }, agente)
    const final = await r.obtenerSolicitud(s.id)
    expect(final).toMatchObject({ estado: 'asignada', proveedorId: 'p-carmen' })
    expect(final?.cotizaciones.at(-1)?.montoCentavos).toBe(280_00)
    expect(await r.listarTrabajosCerca(rosa)).toHaveLength(0)
  })

  it('retirar la oferta; si nadie oferta a tiempo, se cierra y el equipo la pasa a «Fixer elige»', async () => {
    const { r, mover } = mundo()
    const s = await pedir(r, { modo: 'ofertas' })
    const t = await ok(r.ofertar(s.id, { montoCentavos: 300_00 }, rosa))
    const retirado = await ok(r.retirarOferta(s.id, t.misOfertas[0]!.id, rosa))
    expect(retirado.misOfertas[0]?.estado).toBe('retirada')
    mover(sumarHoras(AHORA, 25))
    const cerrada = await r.obtenerSolicitud(s.id)
    expect(cerrada?.publicacion?.resultado).toBe('sin_ofertas')
    await ok(r.ejecutar(s.id, { tipo: 'pasar_a_rapido' }, agente))
    expect((await r.obtenerSolicitud(s.id))?.modo).toBe('rapido')
  })

  it('no acepta un modo que Edgar no habilitó ni un precio sugerido fuera de rango', async () => {
    const solo: FixoConfig = { ...FIXO_CONFIG, modos: { ...FIXO_CONFIG.modos, disponibles: ['rapido'] } }
    const { r } = mundo(solo)
    await expect(pedir(r, { modo: 'ofertas' })).rejects.toThrow()
    const { r: r2 } = mundo()
    await expect(pedir(r2, { modo: 'ofertas', precioSugeridoCentavos: 1_00 })).rejects.toThrow(/rango/)
  })
})
