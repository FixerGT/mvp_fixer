import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { sumarHoras } from '../util/tiempo'
import { disponibilidadPorDefecto } from '../personal/disponibilidad'
import { accionesDisponibles, aplicar, crearSolicitud, puede, type Contexto } from './maquina'
import {
  candidatasRapido,
  modoDe,
  normalizarPedido,
  ofrecimientosPorVencer,
  resolverModo,
  siguienteCandidata,
  situacionRapido,
} from './modos'
import type { Actor, Proveedor, Solicitud } from './tipos'

const AHORA = '2026-11-28T16:00:00.000Z'
const FECHA = '2026-11-30'

const conOfertas: FixoConfig = {
  ...FIXO_CONFIG,
  modos: { ...FIXO_CONFIG.modos, disponibles: ['rapido', 'ofertas'] },
}

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }
const sistema: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }
const comoProveedor = (id: string): Actor => ({ tipo: 'proveedor', id, nombre: id })

function persona(id: string, municipios: Proveedor['municipios'], activo = true): Proveedor {
  return {
    id,
    nombre: id,
    telefono: '55550000',
    municipios,
    activo,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  }
}

const proveedores = [
  persona('rosa', ['guatemala']),
  persona('carmen', ['guatemala']),
  persona('ana', ['guatemala']),
  persona('marta', ['villa-nueva']),
  persona('ines', ['guatemala'], false),
]
const reputaciones = {
  rosa: { estrellas: 4.8 * 20, calificaciones: 20, servicios: 25 },
  carmen: { estrellas: 4.9 * 30, calificaciones: 30, servicios: 40 },
  ana: { estrellas: 4.5 * 10, calificaciones: 10, servicios: 12 },
}

function nueva(over: Partial<Parameters<typeof crearSolicitud>[0]> = {}): Solicitud {
  return crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'express', cantidad: 1 }],
      fecha: FECHA,
      turno: 'manana',
      metodoPago: 'tarjeta',
      aceptaPrivacidad: true,
      ...over,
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
    reputaciones,
    generarCodigosLlegada: () => ({ codigo: '1234', qrToken: 'qr' }),
    ...extra,
  }
}

function paso(s: Solicitud, actor: Actor, accion: Parameters<typeof aplicar>[1], extra: Partial<Contexto> = {}) {
  const r = aplicar(s, accion, ctx(actor, extra))
  if (!r.ok) throw new Error(`${accion.tipo}: ${r.error.codigo} ${r.error.mensaje}`)
  return r.valor.solicitud
}

const archivo = { nombre: 'boleta.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 120_000 }

/** Cotizada, aceptada y con pago verificado: lista para ofrecer. */
function pagada(over: Partial<Parameters<typeof crearSolicitud>[0]> = {}) {
  let s = nueva(over)
  s = paso(s, agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Casa de 3 habitaciones' })
  s = paso(s, cliente, { tipo: 'aceptar_cotizacion', version: 1 })
  s = paso(s, cliente, { tipo: 'subir_comprobante', archivo })
  return paso(s, agente, { tipo: 'verificar_comprobante' })
}

describe('modo de la solicitud', () => {
  it('las solicitudes sin modo son «Fixer elige»', () => {
    expect(modoDe(nueva())).toBe('rapido')
    expect(nueva().modo).toBeUndefined()
  })

  it('usa el predeterminado y rechaza los que Edgar no habilitó', () => {
    expect(resolverModo(undefined, FIXO_CONFIG)).toEqual({ ok: true, valor: 'rapido' })
    const soloRapido: FixoConfig = { ...FIXO_CONFIG, modos: { ...FIXO_CONFIG.modos, disponibles: ['rapido'] } }
    expect(resolverModo('ofertas', soloRapido).ok).toBe(false)
    expect(resolverModo('ofertas', FIXO_CONFIG).ok).toBe(false) // apagado: la BC fija el precio
    expect(resolverModo('ofertas', conOfertas)).toEqual({ ok: true, valor: 'ofertas' })
  })

  it('ajusta lo pedido a lo habilitado: favorita solo en «Fixer elige», precio en rango', () => {
    const FIXO_CONFIG = conOfertas
    expect(normalizarPedido({ modo: 'rapido', personaPreferidaId: 'rosa', precioSugeridoCentavos: 300_00 }, FIXO_CONFIG)).toEqual({
      ok: true,
      valor: { modo: 'rapido', personaPreferidaId: 'rosa', precioSugeridoCentavos: null },
    })
    expect(normalizarPedido({ modo: 'ofertas', personaPreferidaId: 'rosa', precioSugeridoCentavos: 300_00 }, FIXO_CONFIG)).toEqual({
      ok: true,
      valor: { modo: 'ofertas', personaPreferidaId: null, precioSugeridoCentavos: 300_00 },
    })
    expect(normalizarPedido({ modo: 'ofertas', precioSugeridoCentavos: 10_00 }, FIXO_CONFIG).ok).toBe(false)
    const sinFavorita: FixoConfig = {
      ...FIXO_CONFIG,
      modos: { ...FIXO_CONFIG.modos, rapido: { ...FIXO_CONFIG.modos.rapido, permitirFavorita: false } },
    }
    const r = normalizarPedido({ personaPreferidaId: 'rosa' }, sinFavorita)
    expect(r.ok && r.valor.personaPreferidaId).toBeNull()
  })

  it('guarda la favorita y las notas al crear', () => {
    const s = nueva({ personaPreferidaId: 'rosa', notas: '  Tocar el timbre  ' })
    expect(s.personaPreferidaId).toBe('rosa')
    expect(s.notas).toBe('Tocar el timbre')
  })
})

describe('«Fixer elige»: a quién se ofrece', () => {
  it('primero la favorita; luego mejor calificación; fuera de zona e inactivas no', () => {
    const s = pagada({ personaPreferidaId: 'rosa' })
    const orden = candidatasRapido(s, { proveedores, solicitudes: [], reputaciones }).map((c) => c.proveedor.id)
    expect(orden).toEqual(['rosa', 'carmen', 'ana'])
    const sinFavorita = candidatasRapido(pagada(), { proveedores, solicitudes: [], reputaciones })
    expect(sinFavorita.map((c) => c.proveedor.id)).toEqual(['carmen', 'rosa', 'ana'])
  })

  it('no ofrece a quien ya tiene un servicio en esa fecha y turno', () => {
    const otra = { ...pagada(), id: 'otra', proveedorId: 'carmen', estado: 'asignada' as const }
    const ids = candidatasRapido(pagada(), { proveedores, solicitudes: [otra], reputaciones }).map(
      (c) => c.proveedor.id,
    )
    expect(ids).not.toContain('carmen')
  })

  it('no ofrece a quien está en pausa o no trabaja ese día, turno o municipio', () => {
    const base = (id: string) => disponibilidadPorDefecto(id, ['guatemala'], AHORA)
    const disponibilidades = {
      rosa: { ...base('rosa'), enPausa: true },
      carmen: { ...base('carmen'), semana: { ...base('carmen').semana, 1: ['tarde' as const] } }, // lunes solo tarde
      ana: base('ana'),
    }
    const ids = (s: Solicitud) =>
      candidatasRapido(s, { proveedores, solicitudes: [], reputaciones, disponibilidades }).map((c) => c.proveedor.id)
    expect(ids(pagada())).toEqual(['ana']) // lunes 30 en la mañana
    expect(ids(pagada({ turno: 'tarde' }))).toEqual(['carmen', 'ana'])
    // Un día libre puntual también la saca.
    const conDiaLibre = { ...disponibilidades, ana: { ...base('ana'), diasLibres: [FECHA] } }
    expect(candidatasRapido(pagada(), { proveedores, solicitudes: [], reputaciones, disponibilidades: conDiaLibre })).toEqual([])
    // Sin datos de disponibilidad no se filtra (p. ej. la API todavía no los manda).
    expect(ids(pagada()).length).toBeLessThan(candidatasRapido(pagada(), { proveedores, solicitudes: [], reputaciones }).length)
    // Y aplicar() tampoco se la ofrece: con nadie disponible, vuelve al equipo.
    const r = aplicar(pagada(), { tipo: 'ofrecer_servicio' }, ctx(agente, { disponibilidades: conDiaLibre }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('SIN_CANDIDATAS')
    const ofrecida = paso(pagada(), agente, { tipo: 'ofrecer_servicio' }, { disponibilidades })
    expect(ofrecida.ofrecimiento?.proveedorId).toBe('ana')
  })

  it('el equipo ofrece a la mejor; si rechaza, pasa sola a la siguiente; quien acepta queda asignada', () => {
    let s = pagada({ personaPreferidaId: 'rosa' })
    expect(situacionRapido(s)).toBe('por_ofrecer')
    s = paso(s, agente, { tipo: 'ofrecer_servicio' })
    expect(s.ofrecimiento).toMatchObject({ proveedorId: 'rosa', intento: 1 })
    expect(s.ofrecimiento?.venceEn).toBe(sumarHoras(AHORA, 1))
    expect(s.estado).toBe('confirmada')

    // Solo la persona a la que se ofreció responde.
    const ajena = aplicar(s, { tipo: 'aceptar_servicio' }, ctx(comoProveedor('carmen')))
    expect(!ajena.ok && ajena.error.codigo).toBe('SIN_PERMISO')

    s = paso(s, comoProveedor('rosa'), { tipo: 'rechazar_servicio', motivo: 'Tengo cita médica' })
    expect(s.ofrecimientos?.[0]).toMatchObject({ proveedorId: 'rosa', resultado: 'rechazado', motivo: 'Tengo cita médica' })
    expect(s.ofrecimiento).toMatchObject({ proveedorId: 'carmen', intento: 2 })

    s = paso(s, comoProveedor('carmen'), { tipo: 'aceptar_servicio' })
    expect(s.estado).toBe('asignada')
    expect(s.proveedorId).toBe('carmen')
    expect(s.ofrecimiento).toBeNull()
    expect(s.verificacion.codigoLlegada).toBe('1234')
    expect(situacionRapido(s)).toBe('asignada')
  })

  it('sin respuesta a tiempo se vence (solo el sistema) y pasa a la siguiente', () => {
    let s = paso(pagada(), agente, { tipo: 'ofrecer_servicio', proveedorId: 'ana' })
    const antes = aplicar(s, { tipo: 'vencer_ofrecimiento' }, ctx(sistema))
    expect(!antes.ok && antes.error.codigo).toBe('ESTADO_INVALIDO')
    const tarde = sumarHoras(AHORA, 2)
    expect(ofrecimientosPorVencer([s], tarde)).toHaveLength(1)
    const tardia = aplicar(s, { tipo: 'aceptar_servicio' }, ctx(comoProveedor('ana'), { ahora: tarde }))
    expect(!tardia.ok && tardia.error.codigo).toBe('OFRECIMIENTO_VENCIDO')
    s = paso(s, sistema, { tipo: 'vencer_ofrecimiento' }, { ahora: tarde })
    expect(s.ofrecimientos?.[0]?.resultado).toBe('vencido')
    expect(s.ofrecimiento?.proveedorId).toBe('carmen')
  })

  it('después del máximo de intentos vuelve al equipo', () => {
    const config: FixoConfig = {
      ...FIXO_CONFIG,
      modos: { ...FIXO_CONFIG.modos, rapido: { ...FIXO_CONFIG.modos.rapido, maxOfrecimientos: 2 } },
    }
    let s = paso(pagada(), agente, { tipo: 'ofrecer_servicio' }, { config })
    s = paso(s, comoProveedor(s.ofrecimiento!.proveedorId), { tipo: 'rechazar_servicio', motivo: '' }, { config })
    s = paso(s, comoProveedor(s.ofrecimiento!.proveedorId), { tipo: 'rechazar_servicio', motivo: '' }, { config })
    expect(s.ofrecimiento).toBeNull()
    expect(situacionRapido(s)).toBe('sin_respuesta')
    expect(siguienteCandidata(s, { proveedores, solicitudes: [] }, config)).toBeNull()
    // El equipo todavía puede asignar directo.
    s = paso(s, agente, { tipo: 'asignar', proveedorId: 'ana' }, { config })
    expect(s.proveedorId).toBe('ana')
  })

  it('no se ofrece sin pago ni casa verificados, ni a quien no atiende la zona', () => {
    const sinPago = nueva()
    expect(puede(sinPago, 'ofrecer_servicio', 'agente', FIXO_CONFIG).ok).toBe(false)
    const s = pagada()
    expect(puede(s, 'ofrecer_servicio', 'agente', FIXO_CONFIG, { hogarVerificado: false }).ok).toBe(false)
    const lejos = aplicar(s, { tipo: 'ofrecer_servicio', proveedorId: 'marta' }, ctx(agente))
    expect(!lejos.ok && lejos.error.codigo).toBe('PROVEEDOR_FUERA_DE_ZONA')
    const nadie = aplicar(s, { tipo: 'ofrecer_servicio' }, ctx(agente, { proveedores: [proveedores[3]!] }))
    expect(!nadie.ok && nadie.error.codigo).toBe('SIN_CANDIDATAS')
  })

  it('asignar directo cierra el ofrecimiento pendiente', () => {
    let s = paso(pagada(), agente, { tipo: 'ofrecer_servicio', proveedorId: 'rosa' })
    s = paso(s, agente, { tipo: 'asignar', proveedorId: 'carmen' })
    expect(s.ofrecimiento).toBeNull()
    expect(s.proveedorId).toBe('carmen')
  })
})

describe('cambio de persona', () => {
  it('el cliente lo pide con motivo; el equipo reasigna y el pedido queda atendido', () => {
    let s = paso(pagada(), agente, { tipo: 'asignar', proveedorId: 'rosa' })
    expect(accionesDisponibles(s, 'cliente', FIXO_CONFIG)).toContain('pedir_cambio_persona')
    const ajeno = aplicar(s, { tipo: 'pedir_cambio_persona', motivo: 'Prefiero a otra' }, ctx({ ...cliente, id: 'otro' }))
    expect(!ajeno.ok && ajeno.error.codigo).toBe('SIN_PERMISO')
    s = paso(s, cliente, { tipo: 'pedir_cambio_persona', motivo: 'Prefiero a otra persona' })
    expect(s.cambioPersona).toMatchObject({ motivo: 'Prefiero a otra persona', anteriorId: 'rosa' })
    expect(puede(s, 'pedir_cambio_persona', 'cliente', FIXO_CONFIG).ok).toBe(false)
    // La persona anterior ya no es candidata.
    expect(candidatasRapido(s, { proveedores, solicitudes: [] }).map((c) => c.proveedor.id)).not.toContain('rosa')
    s = paso(s, agente, { tipo: 'asignar', proveedorId: 'carmen' })
    expect(s.cambioPersona).toBeNull()
  })

  it('no se pide si ya va en camino o si Edgar lo apaga', () => {
    const s = paso(pagada(), agente, { tipo: 'asignar', proveedorId: 'rosa' })
    expect(puede({ ...s, enCamino: { desde: AHORA } }, 'pedir_cambio_persona', 'cliente', FIXO_CONFIG).ok).toBe(false)
    const apagado: FixoConfig = {
      ...FIXO_CONFIG,
      modos: { ...FIXO_CONFIG.modos, rapido: { ...FIXO_CONFIG.modos.rapido, permitirCambioPersona: false } },
    }
    expect(puede(s, 'pedir_cambio_persona', 'cliente', apagado).ok).toBe(false)
  })
})

describe('el flujo de siempre no cambia', () => {
  it('el cliente con una solicitud cotizada acepta, cancela o cambia la fecha', () => {
    const s = paso(nueva(), agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Casa de 3' })
    expect(accionesDisponibles(s, 'cliente', FIXO_CONFIG)).toEqual(['aceptar_cotizacion', 'cancelar', 'reprogramar'])
  })
})
