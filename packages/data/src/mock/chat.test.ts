import { sumarHoras, type Actor } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const INICIO = '2026-11-28T16:00:00.000Z'
const archivo = { nombre: 'b.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Gabriela López' }
const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa Méndez' }
const carmen: Actor = { tipo: 'proveedor', id: 'p-carmen', nombre: 'Carmen Xicará' }

async function preparar() {
  let ahora = INICIO
  const semilla = crearSemilla()
  semilla.clientes = [{ id: 'c1', nombre: 'Gabriela López', telefono: '55559876', correo: null }]
  semilla.hogares = [
    {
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
        direccion: '5a av',
        referencias: '',
        acceso: { tipo: 'directo', instrucciones: '' },
        coordenadas: null,
        personasDeConfianza: [],
      },
      archivada: false,
      creadaEn: INICIO,
      actualizadaEn: INICIO,
    },
  ]
  const almacen = almacenEnMemoria()
  almacen.escribir(JSON.stringify(semilla))
  let n = 0
  const repo = new MockRepository({
    almacen,
    semilla: () => semilla,
    reloj: () => ahora,
    generarId: () => `id-${++n}`,
  })
  const creada = await repo.crearSolicitud(
    {
      idempotencyKey: 'a0b1c2d3-e4f5-6789-a012-3456789abcde',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    cliente,
  )
  if (!creada.ok) throw new Error(creada.error.mensaje)
  const id = creada.valor.id
  const pasos = [
    () => repo.ejecutar(id, { tipo: 'cotizar', montoCentavos: 30_000, detalle: 'Limpieza básica' }, agente),
    () => repo.ejecutar(id, { tipo: 'aceptar_cotizacion', version: 1 }, cliente),
    () => repo.ejecutar(id, { tipo: 'subir_comprobante', archivo }, cliente),
    () => repo.ejecutar(id, { tipo: 'verificar_comprobante' }, agente),
  ]
  for (const p of pasos) {
    const r = await p()
    if (!r.ok) throw new Error(r.error.mensaje)
  }
  const v = await repo.verificarHogar('h1', { metodo: 'llamada', nota: '' }, agente)
  if (!v.ok) throw new Error(v.error.mensaje)
  return {
    repo,
    id,
    almacen,
    fijarHora: (iso: string) => {
      ahora = iso
    },
    asignar: async (proveedorId: string) => {
      const r = await repo.ejecutar(id, { tipo: 'asignar', proveedorId }, agente)
      if (!r.ok) throw new Error(r.error.mensaje)
    },
  }
}

describe('mock: chat del servicio', () => {
  it('sin asignar: el cliente ve el estado pero no puede escribir; el personal no entra', async () => {
    const { repo, id } = await preparar()
    const c = await repo.listarMensajes(id, cliente)
    expect(c).toMatchObject({
      ok: true,
      valor: { puedeEscribir: false, situacion: { estado: 'sin_asignar' }, participantes: { personal: null } },
    })
    expect((await repo.enviarMensaje(id, 'Hola', cliente)).ok).toBe(false)
    expect(await repo.listarMensajes(id, rosa)).toMatchObject({ ok: false, error: { codigo: 'SIN_PERMISO' } })
  })

  it('cliente y personal se escriben, el teléfono queda oculto y el equipo lo ve', async () => {
    const { repo, id, almacen, asignar } = await preparar()
    await asignar('p-rosa')

    const avisos: number[] = []
    repo.suscribir(() => avisos.push(1))

    const enviado = await repo.enviarMensaje(id, 'Hola Rosa, mi número es 5555 1234', cliente)
    expect(enviado).toMatchObject({ ok: true, valor: { ocultado: true, mensaje: { texto: 'Hola Rosa, mi número es •••' } } })
    expect(avisos.length).toBeGreaterThan(0)
    expect(almacen.leer()).not.toContain('5555 1234')

    const respuesta = await repo.enviarMensaje(id, 'Hola Gabriela, llego a las 8:30', rosa)
    expect(respuesta).toMatchObject({ ok: true, valor: { ocultado: false } })

    const vistaRosa = await repo.listarMensajes(id, rosa)
    if (!vistaRosa.ok) throw new Error(vistaRosa.error.mensaje)
    expect(vistaRosa.valor.participantes).toEqual({ cliente: 'Gabriela', personal: 'Rosa' })
    expect(vistaRosa.valor.mensajes.map((m) => [m.autor.nombre, m.texto])).toEqual([
      ['Gabriela', 'Hola Rosa, mi número es •••'],
      ['Rosa', 'Hola Gabriela, llego a las 8:30'],
    ])

    const equipo = await repo.listarMensajes(id, agente)
    expect(equipo).toMatchObject({ ok: true, valor: { rol: 'equipo', puedeEscribir: true } })
    const media = await repo.enviarMensaje(id, 'Estamos pendientes', agente)
    expect(media).toMatchObject({ ok: true, valor: { mensaje: { autor: { rol: 'equipo', nombre: 'Equipo Fixer' } } } })
  })

  it('cuenta no leídos y los marca al leer', async () => {
    const { repo, id, asignar } = await preparar()
    await asignar('p-rosa')
    await repo.enviarMensaje(id, 'Uno', cliente)
    await repo.enviarMensaje(id, 'Dos', cliente)
    expect(await repo.noLeidos(rosa)).toEqual({ total: 2, porSolicitud: { [id]: 2 } })
    expect((await repo.noLeidos(cliente)).total).toBe(0)
    await repo.marcarLeidos(id, rosa)
    expect((await repo.noLeidos(rosa)).total).toBe(0)
    expect((await repo.noLeidos(agente)).total).toBe(2)
  })

  it('al reasignar, la persona anterior pierde el acceso y la nueva no ve lo anterior', async () => {
    const { repo, id, asignar } = await preparar()
    await asignar('p-rosa')
    await repo.enviarMensaje(id, 'Mensaje para Rosa', cliente)
    await asignar('p-carmen')

    expect(await repo.listarMensajes(id, rosa)).toMatchObject({ ok: false, error: { codigo: 'SIN_PERMISO' } })
    expect((await repo.enviarMensaje(id, 'Sigo aquí', rosa)).ok).toBe(false)
    expect((await repo.noLeidos(rosa)).total).toBe(0)

    const vistaCarmen = await repo.listarMensajes(id, carmen)
    expect(vistaCarmen).toMatchObject({ ok: true, valor: { mensajes: [], participantes: { personal: 'Carmen' } } })
    const cli = await repo.listarMensajes(id, cliente)
    expect(cli.ok && cli.valor.mensajes).toHaveLength(1)

    const eventos = await repo.bitacora({ entidadId: id })
    expect(eventos.map((e) => e.accion)).toContain('chat_reasignado')
  })

  it('la bitácora registra que se abrió y se cerró, nunca los mensajes', async () => {
    const { repo, id, asignar, fijarHora } = await preparar()
    await asignar('p-rosa')
    await repo.enviarMensaje(id, 'Texto privado 5555 1234', cliente)
    let acciones = (await repo.bitacora({ entidadId: id })).map((e) => e.accion)
    expect(acciones.filter((a) => a === 'chat_abierto')).toHaveLength(1)

    const cancelada = await repo.ejecutar(id, { tipo: 'cancelar', motivo: 'Ya no lo necesito' }, cliente)
    expect(cancelada.ok).toBe(true)
    fijarHora(sumarHoras(INICIO, 1))
    const eventos = await repo.bitacora({ entidadId: id })
    acciones = eventos.map((e) => e.accion)
    expect(acciones).toContain('chat_cerrado')
    expect(JSON.stringify(eventos)).not.toContain('Texto privado')

    const c = await repo.listarMensajes(id, cliente)
    expect(c).toMatchObject({ ok: true, valor: { puedeEscribir: false, situacion: { estado: 'cerrado' } } })
    expect(await repo.enviarMensaje(id, 'Hola', cliente)).toMatchObject({ ok: false, error: { codigo: 'CHAT_CERRADO' } })
  })

  it('borra los mensajes pasada la retención', async () => {
    const { repo, id, asignar, fijarHora } = await preparar()
    await asignar('p-rosa')
    await repo.enviarMensaje(id, 'Hola', cliente)
    await repo.ejecutar(id, { tipo: 'cancelar', motivo: 'Ya no lo necesito' }, cliente)
    fijarHora(sumarHoras(INICIO, 24 * 91))
    const c = await repo.listarMensajes(id, agente)
    expect(c.ok && c.valor.mensajes).toEqual([])
    const borrado = (await repo.bitacora({ entidadId: id })).find((e) => e.accion === 'chat_mensajes_borrados')
    expect(borrado?.despues).toEqual({ cantidad: 1, retencionDias: 90 })
  })

  it('limita los mensajes por minuto', async () => {
    const { repo, id, asignar } = await preparar()
    await asignar('p-rosa')
    for (let i = 0; i < 20; i++) {
      const r = await repo.enviarMensaje(id, `m${i}`, cliente)
      expect(r.ok).toBe(true)
    }
    expect(await repo.enviarMensaje(id, 'otro', cliente)).toMatchObject({
      ok: false,
      error: { codigo: 'DEMASIADOS_MENSAJES' },
    })
    expect((await repo.enviarMensaje(id, 'yo sí', rosa)).ok).toBe(true)
  })

  it('otro cliente no entra', async () => {
    const { repo, id, asignar } = await preparar()
    await asignar('p-rosa')
    const otro: Actor = { tipo: 'cliente', id: 'c2', nombre: 'Otra' }
    expect(await repo.listarMensajes(id, otro)).toMatchObject({ ok: false, error: { codigo: 'SIN_PERMISO' } })
    expect(await repo.listarMensajes('no-existe', cliente)).toMatchObject({ ok: false, error: { codigo: 'NO_ENCONTRADA' } })
  })
})
