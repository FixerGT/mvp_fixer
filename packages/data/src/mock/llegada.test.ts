import type { Actor, FotoServicio, Hogar } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

// 11:00 a. m. en Guatemala del día del servicio.
const AHORA = '2026-11-28T17:00:00.000Z'
const HOY = '2026-11-28'

const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía' }
const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa' }
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const otroCliente: Actor = { tipo: 'cliente', id: 'c2', nombre: 'Bea' }
const archivo = { nombre: 'b.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }
const foto: FotoServicio = { id: 'f1', momento: 'fachada', tomadaEn: AHORA, tipoMime: 'image/jpeg', miniatura: 'x' }

const casa: Hogar = {
  id: 'h1',
  clienteId: 'c1',
  alias: 'Casa',
  tipo: 'casa',
  habitaciones: 2,
  banos: 1,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'mixco', zona: 7 },
  privado: {
    direccion: '5a avenida 3-20',
    referencias: '',
    acceso: { tipo: 'directo', instrucciones: '' },
    coordenadas: { lat: 14.63, lng: -90.51 },
    personasDeConfianza: [],
  },
  archivada: false,
  creadaEn: AHORA,
  actualizadaEn: AHORA,
}

function repo() {
  const semilla = crearSemilla()
  semilla.clientes = [{ id: 'c1', nombre: 'Ana', telefono: '55551234', correo: null, contrasenaHash: '' }]
  semilla.hogares = [casa]
  return new MockRepository({ almacen: almacenEnMemoria(), semilla: () => semilla, reloj: () => AHORA })
}

/** Solicitud pagada (confirmada) lista para asignar. */
async function pagada(r: MockRepository) {
  const creada = await r.crearSolicitud(
    {
      idempotencyKey: 'a0b1c2d3-e4f5-6789-a012-3456789abcde',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: HOY,
      turno: 'tarde',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    cliente,
  )
  if (!creada.ok) throw new Error(creada.error.mensaje)
  const id = creada.valor.id
  for (const [actor, accion] of [
    [agente, { tipo: 'cotizar', montoCentavos: 30_000, detalle: 'Limpieza básica' }],
    [cliente, { tipo: 'aceptar_cotizacion', version: 1 }],
    [cliente, { tipo: 'subir_comprobante', archivo }],
    [agente, { tipo: 'verificar_comprobante' }],
  ] as const) {
    const p = await r.ejecutar(id, accion, actor)
    if (!p.ok) throw new Error(p.error.mensaje)
  }
  return id
}

async function asignada(r: MockRepository) {
  const id = await pagada(r)
  const v = await r.verificarHogar('h1', { metodo: 'llamada', nota: 'Confirmó la dirección' }, agente)
  if (!v.ok) throw new Error(v.error.mensaje)
  const a = await r.ejecutar(id, { tipo: 'asignar', proveedorId: 'p-rosa' }, agente)
  if (!a.ok) throw new Error(a.error.mensaje)
  const codigos = await r.codigosDeLlegada(id, cliente)
  if (!codigos) throw new Error('El cliente debía ver sus códigos')
  return { id, codigos }
}

const llegada = (presencial?: { metodo: 'qr' | 'codigo'; valor: string }) => ({
  tipo: 'registrar_llegada' as const,
  en: AHORA,
  foto,
  ...(presencial ? { presencial } : {}),
})

const codigoDistinto = (c: string) => (c === '0000' ? '1111' : '0000')

describe('mock: secretos de llegada', () => {
  it('ninguna lectura del equipo ni del personal trae el código ni el token', async () => {
    const r = repo()
    const { id, codigos } = await asignada(r)
    const token = codigos.contenidoQr.split(':').at(-1)!
    const s = await r.obtenerSolicitud(id)
    const lecturas = [
      s,
      await r.obtenerPorToken(s!.token),
      await r.listarSolicitudes(),
      await r.listarSolicitudesDeCliente('c1'),
      await r.listarServiciosDeProveedor('p-rosa', { desde: HOY, hasta: HOY }),
      await r.obtenerServicioParaProveedor(id, 'p-rosa'),
    ]
    for (const l of lecturas) {
      const t = JSON.stringify(l)
      expect(t).not.toContain(token)
      expect(t).not.toMatch(new RegExp(`"codigoLlegada":"${codigos.codigo}"`))
    }
    expect(s?.verificacion.codigoLlegada).toBe('••••')
  })

  it('solo el cliente dueño obtiene los códigos', async () => {
    const r = repo()
    const { id, codigos } = await asignada(r)
    expect(codigos.codigo).toMatch(/^\d{4}$/)
    expect(codigos.contenidoQr).toMatch(/^FIXER:FX-\d{4}:[a-f0-9]{32}$/)
    expect(await r.codigosDeLlegada(id, otroCliente)).toBeNull()
    expect(await r.codigosDeLlegada(id, agente)).toBeNull()
    expect(await r.codigosDeLlegada(id, rosa)).toBeNull()
  })

  it('la bitácora nunca guarda el código ni el token, ni con intentos fallidos', async () => {
    const r = repo()
    const { id, codigos } = await asignada(r)
    const token = codigos.contenidoQr.split(':').at(-1)!
    await r.ejecutar(id, llegada({ metodo: 'codigo', valor: codigoDistinto(codigos.codigo) }), rosa)
    const ok = await r.ejecutar(id, llegada({ metodo: 'qr', valor: codigos.contenidoQr }), rosa)
    expect(ok.ok).toBe(true)
    const bit = await r.bitacora()
    expect(bit.length).toBeGreaterThan(6)
    const t = JSON.stringify(bit)
    expect(t).not.toContain(token)
    expect(t).not.toContain(`"${codigos.codigo}"`)
  })
})

describe('mock: intentos y bloqueo', () => {
  it('un código incorrecto se guarda como intento y queda en la bitácora', async () => {
    const r = repo()
    const { id, codigos } = await asignada(r)
    const mal = await r.ejecutar(id, llegada({ metodo: 'codigo', valor: codigoDistinto(codigos.codigo) }), rosa)
    expect(!mal.ok && mal.error.codigo).toBe('CODIGO_INCORRECTO')
    // El error que devuelve el repositorio no trae la solicitud interna.
    expect(!mal.ok && 'persistir' in mal.error).toBe(false)
    const s = await r.obtenerSolicitud(id)
    expect(s?.verificacion.intentosFallidos).toBe(1)
    expect(s?.estado).toBe('asignada')
    const bit = await r.bitacora({ entidadId: id })
    expect(bit[0]?.accion).toBe('llegada_codigo_incorrecto')
  })

  it('al quinto intento se bloquea; el cliente ya no recibe códigos y el personal puede llegar sin código', async () => {
    const r = repo()
    const { id, codigos } = await asignada(r)
    const malo = codigoDistinto(codigos.codigo)
    let ultimo = ''
    for (let i = 0; i < 5; i++) {
      const p = await r.ejecutar(id, llegada({ metodo: 'codigo', valor: malo }), rosa)
      if (!p.ok) ultimo = p.error.codigo
    }
    expect(ultimo).toBe('LLEGADA_BLOQUEADA')
    const s = await r.obtenerSolicitud(id)
    expect(s?.verificacion).toMatchObject({ intentosFallidos: 5, bloqueada: true })
    expect((await r.bitacora({ entidadId: id }))[0]?.accion).toBe('llegada_bloqueada')
    expect(await r.codigosDeLlegada(id, cliente)).toBeNull()
    const sinCodigo = await r.ejecutar(id, llegada(), rosa)
    expect(sinCodigo.ok).toBe(true)
  })

  it('un QR ajeno no gasta intentos', async () => {
    const r = repo()
    const { id } = await asignada(r)
    const p = await r.ejecutar(id, llegada({ metodo: 'qr', valor: 'https://ejemplo.com' }), rosa)
    expect(!p.ok && p.error.codigo).toBe('QR_AJENO')
    expect((await r.obtenerSolicitud(id))?.verificacion.intentosFallidos).toBe(0)
  })

  it('el equipo registra la llegada a mano con motivo', async () => {
    const r = repo()
    const { id } = await asignada(r)
    const p = await r.ejecutar(id, { tipo: 'registrar_llegada_manual', motivo: 'Confirmó por llamada' }, agente)
    expect(p.ok).toBe(true)
    if (p.ok) expect(p.valor.verificacion.llegada?.metodo).toBe('manual')
  })
})

describe('mock: verificación de la casa', () => {
  it('sin casa verificada no se asigna', async () => {
    const r = repo()
    const id = await pagada(r)
    const a = await r.ejecutar(id, { tipo: 'asignar', proveedorId: 'p-rosa' }, agente)
    expect(!a.ok && a.error.codigo).toBe('HOGAR_SIN_VERIFICAR')
  })

  it('el equipo la verifica una vez; queda con método, quién y cuándo, y en la bitácora', async () => {
    const r = repo()
    const v = await r.verificarHogar('h1', { metodo: 'foto_whatsapp', nota: 'Mandó la fachada' }, agente)
    expect(v.ok && v.valor).toEqual({ metodo: 'foto_whatsapp', nota: 'Mandó la fachada', por: agente, en: AHORA })
    expect(await r.verificacionHogar('h1')).toMatchObject({ metodo: 'foto_whatsapp' })
    const otra = await r.verificarHogar('h1', { metodo: 'llamada', nota: '' }, agente)
    expect(!otra.ok && otra.error.codigo).toBe('ESTADO_INVALIDO')
    const porCliente = await r.verificarHogar('h1', { metodo: 'llamada', nota: '' }, cliente)
    expect(!porCliente.ok && porCliente.error.codigo).toBe('SIN_PERMISO')
    const bit = await r.bitacora({ entidadId: 'h1' })
    expect(bit.map((e) => e.accion)).toEqual(['verificar_hogar'])
  })

  it('consultar la verificación no registra que se vio la dirección', async () => {
    const r = repo()
    await r.verificacionHogar('h1')
    expect(await r.bitacora({ entidadId: 'h1' })).toEqual([])
  })

  it('se pierde si el cliente cambia el lugar; se conserva si cambia otra cosa', async () => {
    const r = repo()
    await r.verificarHogar('h1', { metodo: 'llamada', nota: '' }, agente)
    const [actual] = await r.listarHogares('c1')
    const alias = await r.guardarHogar({ ...actual!, alias: 'Casa de mamá' }, cliente)
    expect(alias.ok && alias.valor.verificacion).toBeTruthy()
    const nueva = await r.guardarHogar(
      { ...actual!, privado: { ...actual!.privado, direccion: '6a avenida 1-10' } },
      cliente,
    )
    expect(nueva.ok && nueva.valor.verificacion).toBeNull()
    expect(await r.verificacionHogar('h1')).toBeNull()
  })

  it('el cliente no puede marcarla como verificada desde el formulario', async () => {
    const r = repo()
    const [actual] = await r.listarHogares('c1')
    const falsa = await r.guardarHogar(
      { ...actual!, alias: 'Otra', verificacion: { metodo: 'llamada', nota: '', por: agente, en: AHORA } },
      cliente,
    )
    expect(falsa.ok && falsa.valor.verificacion).toBeFalsy()
    expect(await r.verificacionHogar('h1')).toBeNull()
  })

  it('guardar sin cambios no deja eventos', async () => {
    const r = repo()
    const [actual] = await r.listarHogares('c1')
    await r.guardarHogar(actual!, cliente)
    expect(await r.bitacora({ entidadId: 'h1' })).toEqual([])
  })
})
