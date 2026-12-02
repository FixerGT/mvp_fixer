import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { sumarHoras } from '../util/tiempo'
import { aplicar, crearSolicitud, puede, type Contexto } from './maquina'
import {
  elegidaPorAsignar,
  estadoOferta,
  netoParaPersonal,
  ofertasVisibles,
  publicacionesPorCerrar,
  trabajosCercaPara,
  vistaTrabajo,
} from './ofertas'
import type { Actor, Proveedor, Solicitud } from './tipos'

const AHORA = '2026-11-28T16:00:00.000Z'
const FECHA = '2026-11-30'
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }
const sistema: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }
const yo = (id: string): Actor => ({ tipo: 'proveedor', id, nombre: id })

function persona(id: string, municipios: Proveedor['municipios'], verificada = true): Proveedor {
  return {
    id,
    nombre: `${id} Apellido`,
    telefono: '55550000',
    municipios,
    activo: true,
    foto: null,
    identidadVerificadaEn: verificada ? '2026-01-01T00:00:00.000Z' : null,
    reclamosPerdidos: 0,
  }
}
const proveedores = [
  persona('rosa', ['guatemala']),
  persona('carmen', ['guatemala']),
  persona('marta', ['villa-nueva']),
  persona('nueva', ['guatemala'], false),
]

function publicada(precioSugeridoCentavos: number | null = 300_00, fecha = FECHA): Solicitud {
  return crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha,
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
      modo: 'ofertas',
      precioSugeridoCentavos,
      notas: 'El portón se traba',
    },
    { id: 's1', codigo: 'FX-0001', token: 'tok' },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId: 'c1',
      hogarSnapshot: {
        tipo: 'casa',
        habitaciones: 3,
        banos: 2,
        niveles: 1,
        mascotas: false,
        municipioId: 'guatemala',
        zona: 10,
      },
    },
  ).solicitud
}

function ctx(actor: Actor, extra: Partial<Contexto> = {}): Contexto {
  return {
    actor,
    ahora: AHORA,
    config: FIXO_CONFIG,
    solicitudes: [],
    proveedores,
    servicios: SERVICIOS_INICIALES,
    hogarVerificado: true,
    generarCodigosLlegada: () => ({ codigo: '1234', qrToken: 'qr' }),
    ...extra,
  }
}

function paso(s: Solicitud, actor: Actor, accion: Parameters<typeof aplicar>[1], extra: Partial<Contexto> = {}) {
  const r = aplicar(s, accion, ctx(actor, extra))
  if (!r.ok) throw new Error(`${accion.tipo}: ${r.error.codigo} ${r.error.mensaje}`)
  return r.valor.solicitud
}

function error(s: Solicitud, actor: Actor, accion: Parameters<typeof aplicar>[1], extra: Partial<Contexto> = {}) {
  const r = aplicar(s, accion, ctx(actor, extra))
  return r.ok ? null : r.error.codigo
}

describe('publicar el trabajo', () => {
  it('abre la publicación con plazo y precio sugerido; nunca después de que empiece el día', () => {
    const s = publicada()
    expect(s.modo).toBe('ofertas')
    expect(s.publicacion).toMatchObject({
      abiertaHasta: sumarHoras(AHORA, FIXO_CONFIG.modos.ofertas.horasPublicacion),
      precioSugeridoCentavos: 300_00,
      ofertas: [],
      resultado: null,
    })
    expect(s.personaPreferidaId).toBeUndefined()
    const tarde = publicada(null, '2026-11-29')
    expect(tarde.publicacion?.precioSugeridoCentavos).toBeNull()
    expect(tarde.publicacion?.abiertaHasta).toBe('2026-11-29T06:00:00.000Z')
  })

  it('el equipo no cotiza: el precio sale de las ofertas', () => {
    expect(puede(publicada(), 'cotizar', 'agente', FIXO_CONFIG).ok).toBe(false)
  })
})

describe('ofertar', () => {
  it('el personal verificado de la zona oferta; muestra cuánto recibe', () => {
    const s = paso(publicada(), yo('rosa'), { tipo: 'ofertar', montoCentavos: 320_00, comentario: 'Llevo mis productos' })
    expect(s.publicacion?.ofertas[0]).toMatchObject({
      id: 'of-1',
      proveedorId: 'rosa',
      montoCentavos: 320_00,
      estado: 'vigente',
      venceEn: sumarHoras(AHORA, FIXO_CONFIG.modos.ofertas.horasVigenciaOferta),
    })
    expect(netoParaPersonal(320_00, FIXO_CONFIG)).toBe(272_00)
  })

  it('rechaza fuera de zona, sin verificar, fuera de rango, con choque o con el trabajo cerrado', () => {
    const s = publicada()
    expect(error(s, yo('marta'), { tipo: 'ofertar', montoCentavos: 300_00, comentario: '' })).toBe('PROVEEDOR_FUERA_DE_ZONA')
    expect(error(s, yo('nueva'), { tipo: 'ofertar', montoCentavos: 300_00, comentario: '' })).toBe('PROVEEDOR_INVALIDO')
    expect(error(s, yo('rosa'), { tipo: 'ofertar', montoCentavos: 50_00, comentario: '' })).toBe('PRECIO_FUERA_DE_RANGO')
    const ocupada = { ...publicada(), id: 'x', proveedorId: 'rosa', estado: 'asignada' as const, modo: undefined }
    expect(
      error(s, yo('rosa'), { tipo: 'ofertar', montoCentavos: 300_00, comentario: '' }, { solicitudes: [ocupada] }),
    ).toBe('CHOQUE_DE_HORARIO')
    const tarde = sumarHoras(AHORA, 30)
    expect(error(s, yo('rosa'), { tipo: 'ofertar', montoCentavos: 300_00, comentario: '' }, { ahora: tarde })).toBe(
      'PUBLICACION_CERRADA',
    )
  })

  it('una oferta vigente por persona; puede retirarla y volver a ofertar hasta el límite', () => {
    let s = paso(publicada(), yo('rosa'), { tipo: 'ofertar', montoCentavos: 350_00, comentario: '' })
    expect(error(s, yo('rosa'), { tipo: 'ofertar', montoCentavos: 340_00, comentario: '' })).toBe('LIMITE_OFERTAS')
    expect(error(s, yo('carmen'), { tipo: 'retirar_oferta', ofertaId: 'of-1' })).toBe('OFERTA_INVALIDA')
    s = paso(s, yo('rosa'), { tipo: 'retirar_oferta', ofertaId: 'of-1' })
    expect(s.publicacion?.ofertas[0]?.estado).toBe('retirada')
    s = paso(s, yo('rosa'), { tipo: 'ofertar', montoCentavos: 330_00, comentario: '' })
    s = paso(s, yo('rosa'), { tipo: 'retirar_oferta', ofertaId: 'of-2' })
    // Máximo 2 por persona (cuentan las retiradas).
    expect(error(s, yo('rosa'), { tipo: 'ofertar', montoCentavos: 320_00, comentario: '' })).toBe('LIMITE_OFERTAS')
  })

  it('respeta el máximo de ofertas por trabajo', () => {
    const config: FixoConfig = {
      ...FIXO_CONFIG,
      modos: { ...FIXO_CONFIG.modos, ofertas: { ...FIXO_CONFIG.modos.ofertas, maxOfertasPorSolicitud: 1 } },
    }
    const s = paso(publicada(), yo('rosa'), { tipo: 'ofertar', montoCentavos: 300_00, comentario: '' }, { config })
    expect(error(s, yo('carmen'), { tipo: 'ofertar', montoCentavos: 290_00, comentario: '' }, { config })).toBe(
      'LIMITE_OFERTAS',
    )
  })
})

describe('elegir', () => {
  function conDosOfertas() {
    let s = paso(publicada(), yo('rosa'), { tipo: 'ofertar', montoCentavos: 320_00, comentario: 'Llevo productos' })
    s = paso(s, yo('carmen'), { tipo: 'ofertar', montoCentavos: 280_00, comentario: '' })
    return s
  }

  it('el cliente elige: precio aceptado, las otras descartadas, y se asigna al verificar el pago', () => {
    let s = conDosOfertas()
    const visibles = ofertasVisibles(s, proveedores, [], AHORA)
    expect(visibles.map((o) => o.perfil.nombrePila)).toEqual(['carmen', 'rosa'])
    expect(JSON.stringify(visibles)).not.toContain('55550000')

    s = paso(s, cliente, { tipo: 'elegir_oferta', ofertaId: 'of-2' })
    expect(s.estado).toBe('confirmada')
    expect(s.cotizaciones.at(-1)).toMatchObject({ montoCentavos: 280_00, vigente: true })
    expect(s.cotizaciones.at(-1)?.aceptadaEn).toBe(AHORA)
    expect(s.publicacion?.ofertas.map((o) => o.estado)).toEqual(['descartada', 'elegida'])
    expect(s.publicacion?.resultado).toBe('elegida')
    expect(s.personaPreferidaId).toBe('carmen')
    expect(elegidaPorAsignar(s)).toBe('carmen')
    // El pago de siempre: sin verificar, no se asigna.
    expect(puede(s, 'asignar', 'sistema', FIXO_CONFIG).ok).toBe(false)
    s = paso(s, cliente, { tipo: 'subir_comprobante', archivo: { nombre: 'b.jpg', tipoMime: 'image/jpeg', tamanoBytes: 1000 } })
    s = paso(s, agente, { tipo: 'verificar_comprobante' })
    s = paso(s, sistema, { tipo: 'asignar', proveedorId: elegidaPorAsignar(s)! })
    expect(s.estado).toBe('asignada')
    expect(s.proveedorId).toBe('carmen')
    expect(elegidaPorAsignar(s)).toBeNull()
  })

  it('no elige ofertas vencidas, retiradas ni de otro cliente', () => {
    const s = conDosOfertas()
    const tarde = sumarHoras(AHORA, 13)
    expect(estadoOferta(s.publicacion!.ofertas[0]!, tarde)).toBe('vencida')
    expect(error(s, cliente, { tipo: 'elegir_oferta', ofertaId: 'of-1' }, { ahora: tarde })).toBe('OFERTA_INVALIDA')
    expect(error(s, { ...cliente, id: 'otro' }, { tipo: 'elegir_oferta', ofertaId: 'of-1' })).toBe('SIN_PERMISO')
    const retirada = paso(s, yo('rosa'), { tipo: 'retirar_oferta', ofertaId: 'of-1' })
    expect(error(retirada, cliente, { tipo: 'elegir_oferta', ofertaId: 'of-1' })).toBe('OFERTA_INVALIDA')
  })
})

describe('si nadie oferta', () => {
  const tarde = sumarHoras(AHORA, 25)

  it('se cierra al vencer y avisa al equipo (predeterminado)', () => {
    const s = publicada()
    expect(publicacionesPorCerrar([s], AHORA)).toHaveLength(0)
    expect(publicacionesPorCerrar([s], tarde)).toHaveLength(1)
    const cerrada = paso(s, sistema, { tipo: 'cerrar_publicacion' }, { ahora: tarde })
    expect(cerrada.publicacion?.resultado).toBe('sin_ofertas')
    expect(cerrada.modo).toBe('ofertas')
    // El equipo interviene: la pasa a «Fixer elige» y cotiza.
    const rapida = paso(cerrada, agente, { tipo: 'pasar_a_rapido' }, { ahora: tarde })
    expect(rapida.modo).toBe('rapido')
    expect(puede(rapida, 'cotizar', 'agente', FIXO_CONFIG).ok).toBe(true)
  })

  it('o pasa sola a «Fixer elige» si Edgar lo decide', () => {
    const config: FixoConfig = {
      ...FIXO_CONFIG,
      modos: { ...FIXO_CONFIG.modos, ofertas: { ...FIXO_CONFIG.modos.ofertas, siNadieOferta: 'pasar_a_rapido' } },
    }
    const s = paso(publicada(), sistema, { tipo: 'cerrar_publicacion' }, { ahora: tarde, config })
    expect(s.modo).toBe('rapido')
    expect(s.publicacion?.resultado).toBe('paso_a_rapido')
    expect(puede(s, 'cotizar', 'agente', config).ok).toBe(true)
  })

  it('no se cierra mientras quede una oferta por elegir', () => {
    const s = paso(publicada(), yo('rosa'), { tipo: 'ofertar', montoCentavos: 300_00, comentario: '' }, { ahora: sumarHoras(AHORA, 20) })
    expect(publicacionesPorCerrar([s], tarde)).toHaveLength(0)
  })

  it('el cliente puede pasarla a «Fixer elige» cuando quiera', () => {
    const s = paso(paso(publicada(), yo('rosa'), { tipo: 'ofertar', montoCentavos: 300_00, comentario: '' }), cliente, {
      tipo: 'pasar_a_rapido',
    })
    expect(s.modo).toBe('rapido')
    expect(s.publicacion?.ofertas[0]?.estado).toBe('descartada')
  })
})

describe('privacidad de «Trabajos cerca»', () => {
  it('sin dirección, notas ni datos del cliente; solo sus propias ofertas', () => {
    let s = paso(publicada(), yo('carmen'), { tipo: 'ofertar', montoCentavos: 280_00, comentario: '' })
    s = paso(s, yo('rosa'), { tipo: 'ofertar', montoCentavos: 320_00, comentario: '' })
    const v = vistaTrabajo(s, 'rosa', AHORA)
    expect(Object.keys(v).sort()).toEqual(
      [
        'abiertaHasta',
        'casa',
        'codigo',
        'fecha',
        'items',
        'misOfertas',
        'modo',
        'ofrecimiento',
        'precioSugeridoCentavos',
        'solicitudId',
        'turno',
      ].sort(),
    )
    const texto = JSON.stringify(v)
    for (const prohibido of ['c1', 'h1', 'tok', 'portón', 'carmen']) expect(texto).not.toContain(prohibido)
    expect(v.misOfertas).toHaveLength(1)
  })

  it('cada quien ve los trabajos de sus zonas en los que está libre', () => {
    const s = publicada()
    expect(trabajosCercaPara(proveedores[0]!, [s], AHORA)).toHaveLength(1)
    expect(trabajosCercaPara(proveedores[2]!, [s], AHORA)).toHaveLength(0)
    expect(trabajosCercaPara(proveedores[3]!, [s], AHORA)).toHaveLength(0)
    const elegida = paso(paso(s, yo('rosa'), { tipo: 'ofertar', montoCentavos: 300_00, comentario: '' }), cliente, {
      tipo: 'elegir_oferta',
      ofertaId: 'of-1',
    })
    expect(trabajosCercaPara(proveedores[0]!, [elegida], AHORA)).toHaveLength(1)
    expect(trabajosCercaPara(proveedores[1]!, [elegida], AHORA)).toHaveLength(0)
  })
})
