import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG } from '../config/fixo.config'
import { desplazar } from '../mapa/coordenadas'
import { hoyEnGuatemala, sumarDias } from '../util/tiempo'
import {
  debeEnviarPosicion,
  enCaminoDisponible,
  nuevaPosicion,
  puedeCompartirPosicion,
  vaEnCamino,
  vistaEnCamino,
} from './en-camino'
import type { Accion } from './esquemas'
import { accionesDisponibles, aplicar, crearSolicitud, puede, type Contexto } from './maquina'
import type { Actor, Proveedor, Solicitud } from './tipos'

// 9:00 a. m. en Guatemala.
const AHORA = '2026-11-28T15:00:00.000Z'
const HOY = hoyEnGuatemala(new Date(AHORA))
const CASA = { lat: 14.63, lng: -90.51 }

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }
const rosa: Actor = { tipo: 'proveedor', id: 'p1', nombre: 'Rosa' }
const carmen: Actor = { tipo: 'proveedor', id: 'p2', nombre: 'Carmen' }

const proveedor = (id: string, nombre: string): Proveedor => ({
  id,
  nombre,
  telefono: '55550001',
  municipios: ['mixco'],
  activo: true,
  foto: null,
  identidadVerificadaEn: null,
  reclamosPerdidos: 0,
})

function ctx(actor: Actor, ahora = AHORA): Contexto {
  return {
    actor,
    ahora,
    config: FIXO_CONFIG,
    solicitudes: [],
    proveedores: [proveedor('p1', 'Rosa'), proveedor('p2', 'Carmen')],
    servicios: SERVICIOS_INICIALES,
    hogarCoordenadas: CASA,
    hogarVerificado: true,
    generarCodigosLlegada: () => ({ codigo: '4821', qrToken: '0123456789abcdef0123456789abcdef' }),
  }
}

function paso(s: Solicitud, actor: Actor, accion: Accion, ahora = AHORA) {
  const r = aplicar(s, accion, ctx(actor, ahora))
  if (!r.ok) throw new Error(`${accion.tipo}: ${r.error.codigo}`)
  return r.valor
}

function asignada(fecha = HOY): Solicitud {
  let s = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha,
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: 's1', codigo: 'FX-0007', token: 'tok' },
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
  ).solicitud
  const pasos: Array<[Actor, Accion]> = [
    [agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Casa' }],
    [cliente, { tipo: 'aceptar_cotizacion', version: 1 }],
    [cliente, { tipo: 'subir_comprobante', archivo: { nombre: 'b.jpg', tipoMime: 'image/jpeg', tamanoBytes: 1000 } }],
    [agente, { tipo: 'verificar_comprobante' }],
    [agente, { tipo: 'asignar', proveedorId: 'p1' }],
  ]
  for (const [actor, accion] of pasos) s = paso(s, actor, accion).solicitud
  return s
}

const EN_CAMINO: Accion = { tipo: 'marcar_en_camino' }

describe('"Voy en camino"', () => {
  it('la persona asignada lo marca el día del servicio; la bitácora solo dice que salió, sin ubicación', () => {
    const s = asignada()
    expect(accionesDisponibles(s, 'proveedor', FIXO_CONFIG)).toContain('marcar_en_camino')
    expect(enCaminoDisponible(s, rosa, AHORA)).toBe(true)
    const r = paso(s, rosa, EN_CAMINO)
    expect(r.solicitud.estado).toBe('asignada')
    expect(r.solicitud.enCamino).toEqual({ desde: AHORA })
    expect(vaEnCamino(r.solicitud)).toBe(true)
    expect(r.evento.accion).toBe('salio_hacia_casa')
    expect(r.evento.despues).toEqual({ enCamino: { desde: AHORA } })
    expect(JSON.stringify(r.evento)).not.toMatch(/lat|lng|14\.63/)
  })

  it('solo una vez, y nadie más que la persona asignada', () => {
    const s = asignada()
    expect(puede(s, 'marcar_en_camino', 'agente', FIXO_CONFIG).ok).toBe(false)
    expect(puede(s, 'marcar_en_camino', 'cliente', FIXO_CONFIG).ok).toBe(false)
    const otra = aplicar(s, EN_CAMINO, ctx(carmen))
    expect(!otra.ok && otra.error.codigo).toBe('SIN_PERMISO')
    expect(enCaminoDisponible(s, carmen, AHORA)).toBe(false)

    const ya = paso(s, rosa, EN_CAMINO).solicitud
    expect(puede(ya, 'marcar_en_camino', 'proveedor', FIXO_CONFIG).ok).toBe(false)
    expect(enCaminoDisponible(ya, rosa, AHORA)).toBe(false)
  })

  it('no se marca otro día que el del servicio', () => {
    const s = asignada(sumarDias(HOY, 1))
    expect(enCaminoDisponible(s, rosa, AHORA)).toBe(false)
    const r = aplicar(s, EN_CAMINO, ctx(rosa))
    expect(!r.ok && r.error.codigo).toBe('FUERA_DE_FECHA')
  })

  it('no aplica antes de asignar ni después de llegar', () => {
    const s = asignada()
    const llego = paso(s, rosa, {
      tipo: 'registrar_llegada',
      en: AHORA,
      foto: { id: 'f1', momento: 'fachada', tomadaEn: AHORA, tipoMime: 'image/jpeg', miniatura: 'x' },
      ubicacion: { ...CASA, precisionM: 10 },
    }).solicitud
    expect(puede(llego, 'marcar_en_camino', 'proveedor', FIXO_CONFIG).ok).toBe(false)
    const sinAsignar = { ...s, estado: 'confirmada' as const, proveedorId: null }
    expect(puede(sinAsignar, 'marcar_en_camino', 'proveedor', FIXO_CONFIG).ok).toBe(false)
  })

  it('al llegar, al reasignar o al cancelar deja de ir en camino', () => {
    const enCamino = paso(asignada(), rosa, EN_CAMINO).solicitud
    const llego = paso(enCamino, rosa, {
      tipo: 'registrar_llegada',
      en: AHORA,
      foto: { id: 'f1', momento: 'fachada', tomadaEn: AHORA, tipoMime: 'image/jpeg', miniatura: 'x' },
      ubicacion: { ...CASA, precisionM: 10 },
    })
    expect(llego.solicitud.enCamino).toBeNull()
    expect(vaEnCamino(llego.solicitud)).toBe(false)
    // La llegada se mide contra el pin de la casa.
    expect(llego.solicitud.verificacion.llegada?.ubicacion?.distanciaM).toBe(0)

    const manual = paso(enCamino, agente, { tipo: 'registrar_llegada_manual', motivo: 'Confirmó por llamada' })
    expect(manual.solicitud.enCamino).toBeNull()

    const reasignada = paso(enCamino, agente, { tipo: 'asignar', proveedorId: 'p1' })
    expect(reasignada.solicitud.enCamino).toBeNull()

    const cancelada = paso(enCamino, cliente, { tipo: 'cancelar', motivo: 'Ya no lo necesito' })
    expect(cancelada.solicitud.enCamino).toBeNull()
  })
})

describe('ubicación mientras va en camino', () => {
  it('solo la comparte la persona asignada, el día del servicio y mientras va en camino', () => {
    const s = asignada()
    expect(puedeCompartirPosicion(s, rosa, AHORA).ok).toBe(false)
    const enCamino = paso(s, rosa, EN_CAMINO).solicitud
    expect(puedeCompartirPosicion(enCamino, rosa, AHORA).ok).toBe(true)
    expect(puedeCompartirPosicion(enCamino, carmen, AHORA).ok).toBe(false)
    expect(puedeCompartirPosicion(enCamino, cliente, AHORA).ok).toBe(false)
    const manana = new Date(Date.parse(AHORA) + 24 * 3_600_000).toISOString()
    expect(puedeCompartirPosicion(enCamino, rosa, manana).ok).toBe(false)
  })

  it('se guarda redondeada y con la hora en que llegó', () => {
    expect(nuevaPosicion({ lat: 14.630000123, lng: -90.5100004, precisionM: 12.6 }, AHORA)).toEqual({
      lat: 14.63,
      lng: -90.51,
      precisionM: 13,
      en: AHORA,
    })
  })

  it('el teléfono la manda la primera vez, cada 30 s o al moverse más de 50 m', () => {
    const cfg = FIXO_CONFIG.enCamino
    const t0 = 1_000_000
    const ultima = { ...CASA, enMs: t0 }
    expect(debeEnviarPosicion(null, ultima, cfg)).toBe(true)
    expect(debeEnviarPosicion(ultima, { ...desplazar(CASA, 20, 0), enMs: t0 + 10_000 }, cfg)).toBe(false)
    expect(debeEnviarPosicion(ultima, { ...desplazar(CASA, 60, 0), enMs: t0 + 10_000 }, cfg)).toBe(true)
    expect(debeEnviarPosicion(ultima, { ...CASA, enMs: t0 + 30_000 }, cfg)).toBe(true)
  })

  it('la ven el cliente dueño, el equipo y la persona asignada; nadie más', () => {
    const s = paso(asignada(), rosa, EN_CAMINO).solicitud
    const posicion = nuevaPosicion({ ...desplazar(CASA, 1000, 0), precisionM: 10 }, AHORA)
    const ver = (lector: Parameters<typeof vistaEnCamino>[2]) =>
      vistaEnCamino(s, posicion, lector, AHORA, FIXO_CONFIG.enCamino, CASA)
    expect(ver({ tipo: 'cliente', id: 'c1' })).toMatchObject({ desde: AHORA, posicion, vigente: true })
    expect(ver({ tipo: 'agente', id: 'a1' })?.posicion).toEqual(posicion)
    expect(ver({ tipo: 'proveedor', id: 'p1' })).not.toBeNull()
    expect(ver({ tipo: 'cliente', id: 'otro' })).toBeNull()
    expect(ver({ tipo: 'proveedor', id: 'p2' })).toBeNull()
    // La distancia a la casa sí; el pin no.
    const v = ver({ tipo: 'agente', id: 'a1' })!
    expect(v.distanciaM).toBeGreaterThan(990)
    expect(v.distanciaM).toBeLessThan(1010)
    expect(Object.keys(v).sort()).toEqual(['desde', 'distanciaM', 'posicion', 'vigente'])
  })

  it('una ubicación vieja no es vigente y sin "en camino" no hay nada que ver', () => {
    const s = paso(asignada(), rosa, EN_CAMINO).solicitud
    const vieja = nuevaPosicion({ ...CASA, precisionM: 10 }, AHORA)
    const despues = new Date(Date.parse(AHORA) + 6 * 60_000).toISOString()
    expect(vistaEnCamino(s, vieja, { tipo: 'cliente', id: 'c1' }, despues, FIXO_CONFIG.enCamino)?.vigente).toBe(false)
    expect(vistaEnCamino(s, null, { tipo: 'cliente', id: 'c1' }, AHORA, FIXO_CONFIG.enCamino)).toMatchObject({
      posicion: null,
      vigente: false,
      distanciaM: null,
    })
    expect(vistaEnCamino(asignada(), vieja, { tipo: 'cliente', id: 'c1' }, AHORA, FIXO_CONFIG.enCamino)).toBeNull()
  })
})
