import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { hoyEnGuatemala, sumarDias } from '../util/tiempo'
import {
  MASCARA_SECRETO,
  codigosLlegadaPara,
  contenidoQrLlegada,
  generarCodigosLlegada,
  leerQrLlegada,
  revisarPresencial,
  sinSecretos,
} from './llegada'
import { aplicar, crearSolicitud, puede, type Contexto, type EventoNuevo } from './maquina'
import type { Accion } from './esquemas'
import type { Actor, Proveedor, Solicitud } from './tipos'

// 9:00 a. m. en Guatemala: dentro del turno de la tarde del mismo día.
const AHORA = '2026-11-28T15:00:00.000Z'
const HOY = hoyEnGuatemala(new Date(AHORA))
const CODIGO = '4821'
const TOKEN = '0123456789abcdef0123456789abcdef'
const OTRO_TOKEN = 'ffffffffffffffffffffffffffffffff'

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
const proveedores = [proveedor('p1', 'Rosa'), proveedor('p2', 'Carmen')]

const foto = { id: 'f1', momento: 'fachada' as const, tomadaEn: AHORA, tipoMime: 'image/jpeg' as const, miniatura: 'x' }
const archivo = { nombre: 'b.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }

function ctx(actor: Actor, extra: Partial<Contexto> = {}): Contexto {
  return {
    actor,
    ahora: AHORA,
    config: FIXO_CONFIG,
    solicitudes: [],
    proveedores,
    servicios: SERVICIOS_INICIALES,
    hogarCoordenadas: { lat: 14.63, lng: -90.51 },
    hogarVerificado: true,
    generarCodigosLlegada: () => ({ codigo: CODIGO, qrToken: TOKEN }),
    ...extra,
  }
}

function nueva(fecha = HOY): Solicitud {
  return crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha,
      turno: 'tarde',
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
}

function paso(s: Solicitud, actor: Actor, accion: Accion, extra: Partial<Contexto> = {}) {
  const r = aplicar(s, accion, ctx(actor, extra))
  if (!r.ok) throw new Error(`${accion.tipo}: ${r.error.codigo}`)
  return r.valor
}

/** Recorre hasta "asignada" y devuelve también los eventos de bitácora generados. */
function asignada(fecha = HOY): { s: Solicitud; eventos: EventoNuevo[] } {
  const eventos: EventoNuevo[] = []
  let s = nueva(fecha)
  const pasos: Array<[Actor, Accion]> = [
    [agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Casa' }],
    [cliente, { tipo: 'aceptar_cotizacion', version: 1 }],
    [cliente, { tipo: 'subir_comprobante', archivo }],
    [agente, { tipo: 'verificar_comprobante' }],
    [agente, { tipo: 'asignar', proveedorId: 'p1' }],
  ]
  for (const [actor, accion] of pasos) {
    const v = paso(s, actor, accion)
    s = v.solicitud
    eventos.push(v.evento)
  }
  return { s, eventos }
}

const llegada = (presencial?: { metodo: 'qr' | 'codigo'; valor: string }): Accion => ({
  tipo: 'registrar_llegada',
  en: AHORA,
  foto,
  ubicacion: { lat: 14.63, lng: -90.51, precisionM: 20 },
  ...(presencial ? { presencial } : {}),
})

const qrDe = (codigoSolicitud: string, token: string) => `FIXER:${codigoSolicitud}:${token}`

describe('códigos de llegada', () => {
  it('genera 4 dígitos y un token de 32 hex', () => {
    const c = generarCodigosLlegada()
    expect(c.codigo).toMatch(/^\d{4}$/)
    expect(c.qrToken).toMatch(/^[a-f0-9]{32}$/)
  })

  it('el QR lleva el código de la solicitud y el token, y se lee de vuelta', () => {
    const { s } = asignada()
    const texto = contenidoQrLlegada(s)
    expect(texto).toBe(qrDe('FX-0007', TOKEN))
    expect(leerQrLlegada(texto!)).toEqual({ codigo: 'FX-0007', qrToken: TOKEN })
    expect(leerQrLlegada('https://ejemplo.com')).toBeNull()
    expect(leerQrLlegada(`FIXER:FX-0007:${TOKEN.slice(1)}`)).toBeNull()
  })

  it('una sola regla para QR y código', () => {
    const { s } = asignada()
    expect(revisarPresencial(s, 'qr', qrDe('FX-0007', TOKEN))).toBe('correcto')
    expect(revisarPresencial(s, 'qr', qrDe('FX-0007', OTRO_TOKEN))).toBe('incorrecto')
    expect(revisarPresencial(s, 'qr', qrDe('FX-0099', TOKEN))).toBe('ajeno')
    expect(revisarPresencial(s, 'qr', 'hola')).toBe('ajeno')
    expect(revisarPresencial(s, 'codigo', CODIGO)).toBe('correcto')
    expect(revisarPresencial(s, 'codigo', '0000')).toBe('incorrecto')
  })

  it('al reasignar cambian los códigos y se reinician los intentos', () => {
    let { s } = asignada()
    const r = aplicar(s, llegada({ metodo: 'codigo', valor: '0000' }), ctx(rosa))
    if (r.ok || !r.error.persistir) throw new Error('debía fallar y guardarse')
    s = r.error.persistir.solicitud
    expect(s.verificacion.intentosFallidos).toBe(1)
    const otra = paso(s, agente, { tipo: 'asignar', proveedorId: 'p2' }, {
      generarCodigosLlegada: () => ({ codigo: '1357', qrToken: OTRO_TOKEN }),
    }).solicitud
    expect(otra.verificacion).toMatchObject({ codigoLlegada: '1357', qrToken: OTRO_TOKEN, intentosFallidos: 0, bloqueada: false })
    const vieja = aplicar(otra, llegada({ metodo: 'codigo', valor: CODIGO }), ctx(carmen))
    expect(!vieja.ok && vieja.error.codigo).toBe('CODIGO_INCORRECTO')
  })
})

describe('registrar_llegada en persona', () => {
  it('un QR válido cuenta como confirmada en persona', () => {
    const { s } = asignada()
    const n = paso(s, rosa, llegada({ metodo: 'qr', valor: qrDe('FX-0007', TOKEN) })).solicitud
    expect(n.estado).toBe('en_curso')
    expect(n.verificacion.llegada).toMatchObject({ codigo: 'correcto', metodo: 'qr', confianza: 'alta' })
  })

  it('el código de 4 dígitos también', () => {
    const { s } = asignada()
    const n = paso(s, rosa, llegada({ metodo: 'codigo', valor: CODIGO })).solicitud
    expect(n.verificacion.llegada).toMatchObject({ codigo: 'correcto', metodo: 'codigo' })
  })

  it('un QR que no es de Fixer o es de otro servicio no gasta intentos', () => {
    const { s } = asignada()
    for (const valor of ['hola', qrDe('FX-0099', TOKEN)]) {
      const r = aplicar(s, llegada({ metodo: 'qr', valor }), ctx(rosa))
      expect(r.ok).toBe(false)
      if (r.ok) return
      expect(r.error.codigo).toBe('QR_AJENO')
      expect(r.error.persistir).toBeUndefined()
    }
  })

  it('un QR de este servicio con otro token sí suma un intento', () => {
    const { s } = asignada()
    const r = aplicar(s, llegada({ metodo: 'qr', valor: qrDe('FX-0007', OTRO_TOKEN) }), ctx(rosa))
    expect(!r.ok && r.error.codigo).toBe('CODIGO_INCORRECTO')
    expect(!r.ok && r.error.persistir?.solicitud.verificacion.intentosFallidos).toBe(1)
  })

  it('suma intentos y bloquea al máximo configurado', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, llegada: { ...FIXO_CONFIG.llegada, intentosMaximos: 3 } }
    let { s } = asignada()
    const codigos: string[] = []
    for (let i = 1; i <= 3; i++) {
      const r = aplicar(s, llegada({ metodo: 'codigo', valor: '0000' }), ctx(rosa, { config }))
      if (r.ok || !r.error.persistir) throw new Error('debía fallar y guardarse')
      codigos.push(r.error.codigo)
      s = r.error.persistir.solicitud
      expect(s.verificacion.intentosFallidos).toBe(i)
      expect(s.estado).toBe('asignada')
    }
    expect(codigos).toEqual(['CODIGO_INCORRECTO', 'CODIGO_INCORRECTO', 'LLEGADA_BLOQUEADA'])
    expect(s.verificacion.bloqueada).toBe(true)

    // Bloqueada: ni el código correcto sirve, y no se suman más intentos.
    const correcto = aplicar(s, llegada({ metodo: 'codigo', valor: CODIGO }), ctx(rosa, { config }))
    expect(!correcto.ok && correcto.error.codigo).toBe('LLEGADA_BLOQUEADA')
    expect(!correcto.ok && correcto.error.persistir).toBeUndefined()

    // Pero se puede marcar la llegada sin código (no hay nadie) y el cliente recibe el aviso.
    const sinNadie = paso(s, rosa, llegada(), { config }).solicitud
    expect(sinNadie.verificacion.llegada).toMatchObject({ codigo: 'sin_codigo', metodo: 'sin_codigo' })
  })

  it('el mensaje dice cuántos intentos quedan', () => {
    const { s } = asignada()
    const r = aplicar(s, llegada({ metodo: 'codigo', valor: '0000' }), ctx(rosa))
    expect(!r.ok && r.error.mensaje).toContain('Te quedan 4 intentos')
  })

  it('el código solo sirve el día del servicio (y no suma intentos)', () => {
    const { s } = asignada(sumarDias(HOY, 1))
    const r = aplicar(s, llegada({ metodo: 'codigo', valor: '0000' }), ctx(rosa))
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error.codigo).toBe('FUERA_DE_FECHA')
    expect(r.error.persistir).toBeUndefined()
  })

  it('solo la persona asignada marca la llegada; el equipo no', () => {
    const { s } = asignada()
    const otra = aplicar(s, llegada({ metodo: 'codigo', valor: CODIGO }), ctx(carmen))
    expect(!otra.ok && otra.error.codigo).toBe('SIN_PERMISO')
    const equipo = aplicar(s, llegada({ metodo: 'codigo', valor: CODIGO }), ctx(agente))
    expect(!equipo.ok && equipo.error.codigo).toBe('SIN_PERMISO')
  })

  it('respeta los métodos habilitados', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, llegada: { ...FIXO_CONFIG.llegada, metodos: ['codigo'] } }
    const { s } = asignada()
    const r = aplicar(s, llegada({ metodo: 'qr', valor: qrDe('FX-0007', TOKEN) }), ctx(rosa, { config }))
    expect(!r.ok && r.error.codigo).toBe('METODO_NO_PERMITIDO')
  })
})

describe('llegada sin nadie en casa', () => {
  it('sigue funcionando con ubicación y foto de fachada', () => {
    const { s } = asignada()
    const n = paso(s, rosa, llegada()).solicitud
    expect(n.estado).toBe('en_curso')
    expect(n.verificacion.llegada).toMatchObject({ codigo: 'sin_codigo', metodo: 'sin_codigo', confianza: 'alta' })
    expect(n.verificacion.llegada?.fotoFachada?.id).toBe('f1')
  })

  it('lejos de la casa queda con confianza baja (el cliente recibe «¿No es así?»)', () => {
    const { s } = asignada()
    const lejos: Accion = { ...llegada(), ubicacion: { lat: 14.7, lng: -90.6, precisionM: 20 } } as Accion
    const n = paso(s, rosa, lejos).solicitud
    expect(n.verificacion.llegada?.confianza).toBe('baja')
  })
})

describe('registrar_llegada_manual', () => {
  const manual: Accion = { tipo: 'registrar_llegada_manual', motivo: 'El cliente confirmó por llamada' }

  it('el equipo la registra con motivo el día del servicio', () => {
    const { s } = asignada()
    const v = paso(s, agente, manual)
    expect(v.solicitud.estado).toBe('en_curso')
    expect(v.solicitud.verificacion.llegada).toMatchObject({
      metodo: 'manual',
      fotoFachada: null,
      manual: { motivo: 'El cliente confirmó por llamada', por: agente },
    })
    expect(v.evento.accion).toBe('llegada_manual')
  })

  it('funciona aunque la confirmación en persona esté bloqueada', () => {
    let { s } = asignada()
    s = { ...s, verificacion: { ...s.verificacion, intentosFallidos: 5, bloqueada: true } }
    expect(paso(s, agente, manual).solicitud.estado).toBe('en_curso')
  })

  it('solo el día del servicio', () => {
    const { s } = asignada(sumarDias(HOY, 2))
    const r = aplicar(s, manual, ctx(agente))
    expect(!r.ok && r.error.codigo).toBe('FUERA_DE_FECHA')
  })

  it('no la puede hacer el personal ni el cliente, y se puede apagar', () => {
    const { s } = asignada()
    expect(puede(s, 'registrar_llegada_manual', 'proveedor', FIXO_CONFIG).ok).toBe(false)
    expect(puede(s, 'registrar_llegada_manual', 'cliente', FIXO_CONFIG).ok).toBe(false)
    const config: FixoConfig = { ...FIXO_CONFIG, llegada: { ...FIXO_CONFIG.llegada, permitirManual: false } }
    const r = aplicar(s, manual, ctx(agente, { config }))
    expect(!r.ok && r.error.codigo).toBe('METODO_NO_PERMITIDO')
  })
})

describe('casa verificada antes de asignar', () => {
  const asignar: Accion = { tipo: 'asignar', proveedorId: 'p1' }
  function pagada(): Solicitud {
    let s = nueva()
    for (const [actor, accion] of [
      [agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Casa' }],
      [cliente, { tipo: 'aceptar_cotizacion', version: 1 }],
      [cliente, { tipo: 'subir_comprobante', archivo }],
      [agente, { tipo: 'verificar_comprobante' }],
    ] as Array<[Actor, Accion]>) {
      s = paso(s, actor, accion).solicitud
    }
    return s
  }

  it('no se asigna si la casa no está verificada', () => {
    const s = pagada()
    const r = aplicar(s, asignar, ctx(agente, { hogarVerificado: false }))
    expect(!r.ok && r.error.codigo).toBe('HOGAR_SIN_VERIFICAR')
    // Si el repositorio no dice nada, se toma como no verificada.
    const sinDato = aplicar(s, asignar, ctx(agente, { hogarVerificado: undefined }))
    expect(!sinDato.ok && sinDato.error.codigo).toBe('HOGAR_SIN_VERIFICAR')
    expect(puede(s, 'asignar', 'agente', FIXO_CONFIG, { hogarVerificado: false }).ok).toBe(false)
    expect(puede(s, 'asignar', 'agente', FIXO_CONFIG, { hogarVerificado: true }).ok).toBe(true)
  })

  it('se puede apagar en la configuración', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, exigirHogarVerificado: false }
    const r = aplicar(pagada(), asignar, ctx(agente, { hogarVerificado: false, config }))
    expect(r.ok).toBe(true)
  })
})

describe('secretos', () => {
  const contieneSecreto = (x: unknown) => {
    const t = JSON.stringify(x)
    return t.includes(CODIGO) || t.includes(TOKEN)
  }

  it('sinSecretos enmascara el código y el token', () => {
    const { s } = asignada()
    const m = sinSecretos(s)
    expect(m.verificacion.codigoLlegada).toBe(MASCARA_SECRETO)
    expect(m.verificacion.qrToken).toBe(MASCARA_SECRETO)
    expect(contieneSecreto(m)).toBe(false)
    // No toca el original.
    expect(s.verificacion.codigoLlegada).toBe(CODIGO)
  })

  it('ningún evento de bitácora lleva el código ni el token', () => {
    let { s, eventos } = asignada()
    const todos = [...eventos]
    const fallido = aplicar(s, llegada({ metodo: 'codigo', valor: '0000' }), ctx(rosa))
    if (fallido.ok || !fallido.error.persistir) throw new Error('debía fallar')
    todos.push(fallido.error.persistir.evento)
    const qrMalo = aplicar(s, llegada({ metodo: 'qr', valor: qrDe('FX-0007', OTRO_TOKEN) }), ctx(rosa))
    if (qrMalo.ok || !qrMalo.error.persistir) throw new Error('debía fallar')
    todos.push(qrMalo.error.persistir.evento)
    expect(JSON.stringify(todos)).not.toContain(OTRO_TOKEN)
    const ok = paso(s, rosa, llegada({ metodo: 'qr', valor: qrDe('FX-0007', TOKEN) }))
    todos.push(ok.evento)
    s = ok.solicitud
    expect(todos.length).toBeGreaterThan(5)
    for (const ev of todos) expect(contieneSecreto(ev)).toBe(false)
  })

  it('solo el cliente dueño obtiene los códigos, el día del servicio y con el servicio asignado', () => {
    const { s } = asignada()
    expect(codigosLlegadaPara(s, cliente, AHORA)).toEqual({
      codigo: CODIGO,
      contenidoQr: qrDe('FX-0007', TOKEN),
    })
    expect(codigosLlegadaPara(s, { tipo: 'cliente', id: 'otro' }, AHORA)).toBeNull()
    expect(codigosLlegadaPara(s, agente, AHORA)).toBeNull()
    expect(codigosLlegadaPara(s, rosa, AHORA)).toBeNull()
    expect(codigosLlegadaPara(s, cliente, '2026-11-27T15:00:00.000Z')).toBeNull()
    expect(codigosLlegadaPara({ ...s, estado: 'en_curso' }, cliente, AHORA)).toBeNull()
    const bloqueada = { ...s, verificacion: { ...s.verificacion, bloqueada: true } }
    expect(codigosLlegadaPara(bloqueada, cliente, AHORA)).toBeNull()
  })
})
