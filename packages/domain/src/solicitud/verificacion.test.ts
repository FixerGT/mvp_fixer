import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG as CONFIG } from '../config/fixo.config'
import { hoyEnGuatemala, sumarHoras } from '../util/tiempo'
import { aplicar, crearSolicitud, puede, type Contexto } from './maquina'
// puede se usa en vencer_ventana
import type { Actor, Proveedor, Solicitud } from './tipos'
import { confianzaLlegada, pendientesDeVencer } from './verificacion'

const AHORA = '2026-11-28T15:00:00.000Z'
const HOY = hoyEnGuatemala(new Date(AHORA))

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }
const proveedor: Actor = { tipo: 'proveedor', id: 'p1', nombre: 'Rosa' }
const sistema: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }

const proveedores: Proveedor[] = [
  {
    id: 'p1',
    nombre: 'Rosa',
    telefono: '55550001',
    municipios: ['mixco', 'guatemala'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  },
]

const foto = (momento: 'fachada' | 'antes' | 'despues', id: string) => ({
  id,
  momento,
  tomadaEn: AHORA,
  tipoMime: 'image/jpeg' as const,
  miniatura: 'x',
})

function base(): Solicitud {
  const { solicitud } = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: HOY,
      turno: 'tarde',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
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
        municipioId: 'mixco',
        zona: 7,
      },
    },
  )
  return solicitud
}

function ctx(actor: Actor, extra: Partial<Contexto> = {}): Contexto {
  return {
    actor,
    ahora: AHORA,
    config: CONFIG,
    solicitudes: [],
    proveedores,
    servicios: SERVICIOS_INICIALES,
    hogarCoordenadas: { lat: 14.63, lng: -90.51 },
    hogarVerificado: true,
    ...extra,
  }
}

/** Un código de 4 dígitos que no es el de la solicitud. */
const codigoDistinto = (c: string) => (c === '0000' ? '1111' : '0000')

const archivo = { nombre: 'b.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }

function hastaAsignada(s: Solicitud): Solicitud {
  let actual = s
  const pasos = [
    [agente, { tipo: 'cotizar' as const, montoCentavos: 35000, detalle: 'Casa' }],
    [cliente, { tipo: 'aceptar_cotizacion' as const, version: 1 }],
    [cliente, { tipo: 'subir_comprobante' as const, archivo }],
    [agente, { tipo: 'verificar_comprobante' as const }],
    [agente, { tipo: 'asignar' as const, proveedorId: 'p1' }],
  ] as const
  for (const [act, accion] of pasos) {
    const r = aplicar(actual, accion, ctx(act))
    if (!r.ok) throw new Error(r.error.mensaje)
    actual = r.valor.solicitud
  }
  return actual
}

describe('confianzaLlegada', () => {
  it('alta con código correcto o distancia corta', () => {
    expect(confianzaLlegada(null, 'correcto', null, true)).toBe('alta')
    expect(confianzaLlegada(100, 'sin_codigo', 80, true)).toBe('alta')
  })
  it('media con distancia moderada o sin GPS pero con foto', () => {
    expect(confianzaLlegada(300, 'sin_codigo', 200, true)).toBe('media')
    expect(confianzaLlegada(null, 'sin_codigo', null, true)).toBe('media')
  })
  it('baja en otros casos', () => {
    expect(confianzaLlegada(2000, 'sin_codigo', 50, true)).toBe('baja')
  })
})

describe('registrar_llegada', () => {
  it('rechaza código incorrecto', () => {
    const s = hastaAsignada(base())
    const r = aplicar(
      s,
      {
        tipo: 'registrar_llegada',
        en: AHORA,
        foto: foto('fachada', 'f1'),
        presencial: { metodo: 'codigo', valor: codigoDistinto(s.verificacion.codigoLlegada) },
      },
      ctx(proveedor),
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('CODIGO_INCORRECTO')
  })
})

describe('registrar_salida y confirmación', () => {
  it('exige fotos y duración mínima', () => {
    let s = hastaAsignada(base())
    const codigo = s.verificacion.codigoLlegada
    const llegada = aplicar(
      s,
      {
        tipo: 'registrar_llegada',
        en: AHORA,
        foto: foto('fachada', 'f1'),
        presencial: { metodo: 'codigo', valor: codigo },
      },
      ctx(proveedor),
    )
    if (!llegada.ok) throw new Error(llegada.error.mensaje)
    s = llegada.valor.solicitud

    const sinFotos = aplicar(
      s,
      { tipo: 'registrar_salida', en: sumarHoras(AHORA, 4) },
      ctx(proveedor, { ahora: sumarHoras(AHORA, 4) }),
    )
    expect(sinFotos.ok).toBe(false)

    for (let i = 0; i < 3; i++) {
      const r = aplicar(
        s,
        { tipo: 'subir_foto', momento: 'antes', foto: foto('antes', `a${i}`) },
        ctx(proveedor),
      )
      if (!r.ok) throw new Error(r.error.mensaje)
      s = r.valor.solicitud
    }
    for (let i = 0; i < 3; i++) {
      const r = aplicar(
        s,
        { tipo: 'subir_foto', momento: 'despues', foto: foto('despues', `d${i}`) },
        ctx(proveedor),
      )
      if (!r.ok) throw new Error(r.error.mensaje)
      s = r.valor.solicitud
    }

    const salidaEn = sumarHoras(AHORA, 4)
    const salida = aplicar(s, { tipo: 'registrar_salida', en: salidaEn }, ctx(proveedor, { ahora: salidaEn }))
    expect(salida.ok).toBe(true)
    if (!salida.ok) return
    expect(salida.valor.solicitud.estado).toBe('finalizada')
    expect(salida.valor.solicitud.verificacion.ventanaHasta).toBeTruthy()
  })

  it('efectivo distinto abre disputa de cobro', () => {
    let s = hastaAsignada(base())
    s = { ...s, metodoPago: 'efectivo' }
    const codigo = s.verificacion.codigoLlegada
    const llegada2 = aplicar(
      s,
      {
        tipo: 'registrar_llegada',
        en: AHORA,
        foto: foto('fachada', 'f1'),
        presencial: { metodo: 'codigo', valor: codigo },
      },
      ctx(proveedor),
    )
    if (!llegada2.ok) throw new Error(llegada2.error.mensaje)
    s = llegada2.valor.solicitud

    for (const id of ['a1', 'a2', 'a3', 'd1', 'd2', 'd3']) {
      const r = aplicar(
        s,
        {
          tipo: 'subir_foto',
          momento: id.startsWith('a') ? 'antes' : 'despues',
          foto: foto(id.startsWith('a') ? 'antes' : 'despues', id),
        },
        ctx(proveedor),
      )
      if (!r.ok) throw new Error(r.error.mensaje)
      s = r.valor.solicitud
    }

    const salidaEn = sumarHoras(AHORA, 4)
    const salida2 = aplicar(
      s,
      { tipo: 'registrar_salida', en: salidaEn, cobroEfectivoCentavos: 40_000 },
      ctx(proveedor, { ahora: salidaEn }),
    )
    if (!salida2.ok) throw new Error(salida2.error.mensaje)
    s = salida2.valor.solicitud

    const conf = aplicar(
      s,
      { tipo: 'confirmar_servicio', efectivoDeclaradoCentavos: 35_000 },
      ctx(cliente, { ahora: sumarHoras(salidaEn, 1) }),
    )
    expect(conf.ok).toBe(true)
    if (conf.ok) expect(conf.valor.solicitud.estado).toBe('en_disputa')
  })
})

describe('vencer_ventana', () => {
  it('no vence en el borde exacto; sí después', () => {
    const ventana = '2026-11-29T18:00:00.000Z'
    const s = {
      ...base(),
      estado: 'finalizada' as const,
      verificacion: {
        ...base().verificacion,
        ventanaHasta: ventana,
        salida: { en: AHORA, recibidaEn: AHORA, ubicacion: null, cobroEfectivoCentavos: null },
      },
    }
    expect(puede(s, 'vencer_ventana', 'sistema', CONFIG).ok).toBe(true)
    const enBorde = aplicar(s, { tipo: 'vencer_ventana' }, ctx(sistema, { ahora: ventana }))
    expect(enBorde.ok).toBe(false)
    const despues = aplicar(
      s,
      { tipo: 'vencer_ventana' },
      ctx(sistema, { ahora: new Date(new Date(ventana).getTime() + 1000).toISOString() }),
    )
    expect(despues.ok).toBe(true)
    expect(pendientesDeVencer([s], sumarHoras(ventana, 1))).toHaveLength(1)
  })
})