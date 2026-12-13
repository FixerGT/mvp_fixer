import type { Actor, Hogar } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

// Sábado 28 nov, 10:00 en Guatemala. El servicio es el lunes 30 en la mañana.
const SABADO = '2026-11-28T16:00:00.000Z'
const DOMINGO_TARDE = '2026-11-29T20:00:00.000Z' // ya pasó el límite sin cargo (dom 8:00)

const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía' }
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa' }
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
  ubicacion: { municipioId: 'mixco', zona: 7 },
  privado: {
    direccion: '5a avenida 3-20',
    referencias: '',
    acceso: { tipo: 'directo', instrucciones: '' },
    coordenadas: null,
    personasDeConfianza: [],
  },
  archivada: false,
  creadaEn: SABADO,
  actualizadaEn: SABADO,
}

function mundo() {
  let ahora = SABADO
  const semilla = crearSemilla()
  semilla.clientes = [{ id: 'c1', nombre: 'Ana López', telefono: '55551234', correo: null }]
  semilla.hogares = [casa]
  const r = new MockRepository({ almacen: almacenEnMemoria(), semilla: () => semilla, reloj: () => ahora })
  return { r, reloj: (iso: string) => (ahora = iso) }
}

async function paso(r: MockRepository, id: string, accion: Parameters<MockRepository['ejecutar']>[1], actor: Actor) {
  const p = await r.ejecutar(id, accion, actor)
  if (!p.ok) throw new Error(`${accion.tipo}: ${p.error.mensaje}`)
  return p.valor
}

/** Pedida, cotizada (Q 350), pagada, casa verificada y asignada a Rosa. */
async function asignada(r: MockRepository, idem = 'a0b1c2d3-e4f5-6789-a012-3456789abcde', fecha = '2026-11-30') {
  const creada = await r.crearSolicitud(
    {
      idempotencyKey: idem,
      hogarId: 'h1',
      items: [{ servicioId: 'express', cantidad: 1 }],
      fecha,
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    cliente,
  )
  if (!creada.ok) throw new Error(creada.error.mensaje)
  const id = creada.valor.id
  await paso(r, id, { tipo: 'cotizar', montoCentavos: 35_000, detalle: 'Limpieza básica' }, agente)
  await paso(r, id, { tipo: 'aceptar_cotizacion', version: 1 }, cliente)
  await paso(r, id, { tipo: 'subir_comprobante', archivo }, cliente)
  await paso(r, id, { tipo: 'verificar_comprobante' }, agente)
  if (!(await r.verificacionHogar('h1'))) await r.verificarHogar('h1', { metodo: 'llamada', nota: 'Confirmó' }, agente)
  await paso(r, id, { tipo: 'asignar', proveedorId: 'p-rosa' }, agente)
  return id
}

describe('mock: avisos del cliente', () => {
  it('salen de la bitácora, con no leídos, y se marcan solo los propios', async () => {
    const { r } = mundo()
    const id = await asignada(r)
    const avisos = await r.listarAvisos(cliente)
    expect(avisos.map((a) => a.tipo)).toEqual(['persona_asignada', 'pago_verificado', 'cotizacion_lista'])
    expect(avisos.every((a) => !a.leido && a.solicitudId === id)).toBe(true)
    expect(avisos[0]).toMatchObject({ titulo: 'Rosa te atenderá', texto: 'Llega el lunes 30 de noviembre, entre 08:00 y 12:00.' })

    await r.marcarAvisosLeidos([avisos[0]!.id, 'ajeno'], cliente)
    expect((await r.listarAvisos(cliente)).filter((a) => !a.leido)).toHaveLength(2)
    await r.marcarAvisosLeidos('todos', cliente)
    expect((await r.listarAvisos(cliente)).some((a) => !a.leido)).toBe(false)
    // El equipo no tiene centro de avisos de cliente.
    expect(await r.listarAvisos(agente)).toEqual([])
  })
})

describe('mock: cambiar la fecha y cancelar', () => {
  it('cambiar la fecha mantiene a Rosa si está libre y ella se entera', async () => {
    const { r } = mundo()
    const id = await asignada(r)
    const s = await paso(r, id, { tipo: 'reprogramar', fecha: '2026-12-02', turno: 'tarde', motivo: 'Cita médica' }, cliente)
    expect(s).toMatchObject({ fecha: '2026-12-02', turno: 'tarde', estado: 'asignada', proveedorId: 'p-rosa' })
    const deRosa = await r.listarAvisos(rosa)
    expect(deRosa.map((a) => a.tipo)).toEqual(['servicio_otra_fecha', 'servicio_nuevo'])
    // El cliente no recibe aviso de lo que hizo él.
    expect((await r.listarAvisos(cliente)).some((a) => a.tipo === 'fecha_cambiada')).toBe(false)
    const bitacora = await r.bitacora({ entidadId: id })
    expect(bitacora.find((ev) => ev.accion === 'reprogramar')).toMatchObject({ actor: { tipo: 'cliente' }, despues: { asignacion: 'se_mantiene' } })
  })

  it('si Rosa no puede el nuevo día, se libera: el cliente y Rosa se enteran y el equipo reasigna', async () => {
    const { r } = mundo()
    await asignada(r, '11111111-1111-4111-8111-111111111111', '2026-12-02')
    const id = await asignada(r, '22222222-2222-4222-8222-222222222222', '2026-11-30')
    const s = await paso(r, id, { tipo: 'reprogramar', fecha: '2026-12-02', turno: 'manana', motivo: '' }, cliente)
    expect(s).toMatchObject({ estado: 'confirmada', proveedorId: null })
    expect((await r.listarAvisos(cliente))[0]).toMatchObject({ tipo: 'persona_liberada', solicitudId: id })
    expect((await r.listarAvisos(rosa))[0]).toMatchObject({ tipo: 'servicio_liberado', solicitudId: id })
    expect(await r.listarServiciosDeProveedor('p-rosa', { desde: '2026-11-30', hasta: '2026-12-02' })).toHaveLength(1)
  })

  it('cancelar a tiempo o dentro del retracto no cobra; el aviso a Rosa no promete monto', async () => {
    const { r, reloj } = mundo()
    const aTiempo = await asignada(r, '33333333-3333-4333-8333-333333333333', '2026-12-03')
    const s1 = await paso(r, aTiempo, { tipo: 'cancelar', motivo: 'Ya no lo necesito' }, cliente)
    expect(s1.cancelacion?.cargo).toMatchObject({ cargoCentavos: 0, devolucionCentavos: 35_000 })

    const tarde = await asignada(r, '44444444-4444-4444-8444-444444444444', '2026-11-30')
    reloj(DOMINGO_TARDE)
    const s2 = await paso(r, tarde, { tipo: 'cancelar', motivo: 'Me surgió un viaje' }, cliente)
    // Contrató hace poco: dentro de los 5 días hábiles de retracto no hay cargo aunque falten menos de 24 h.
    expect(s2.cancelacion?.cargo).toMatchObject({ cargoCentavos: 0, devolucionCentavos: 35_000 })
    expect(s2.cancelacion?.regla).toBe('retracto')
    // La persona no recibe parte (sin cargo), así que el aviso no dice monto.
    const aviso = (await r.listarAvisos(rosa)).find((a) => a.solicitudId === tarde && a.tipo === 'servicio_cancelado')
    expect(aviso?.texto).not.toContain('recibes')
  })
})

describe('mock: calificación del personal', () => {
  it('el promedio de Rosa sale de los servicios cerrados, sin comentarios', async () => {
    const { r } = mundo()
    expect(await r.calificacionProveedor('p-rosa')).toMatchObject({ promedio: null, servicios: 0 })
    const id = await asignada(r)
    // Para la prueba se cierra directo en el estado del mock (el recorrido completo ya se prueba aparte).
    const almacen = (r as unknown as { op: { almacen: { leer(): string; escribir(v: string): void } } }).op.almacen
    const e = JSON.parse(almacen.leer()) as { solicitudes: Array<{ id: string; estado: string }> }
    e.solicitudes.find((s) => s.id === id)!.estado = 'cerrada'
    almacen.escribir(JSON.stringify(e))

    await paso(r, id, { tipo: 'evaluar', estrellas: 4, comentario: 'Muy bien', etiquetas: ['Puntual'] }, cliente)
    await paso(r, id, { tipo: 'dar_propina', montoCentavos: 2_000, metodo: 'tarjeta' }, cliente)
    const c = await r.calificacionProveedor('p-rosa')
    expect(c).toEqual({ proveedorId: 'p-rosa', promedio: 4, calificaciones: 1, servicios: 1, etiquetas: [{ etiqueta: 'Puntual', veces: 1 }] })
    expect(JSON.stringify(c)).not.toContain('Muy bien')
    // Rosa no recibe aviso de la calificación.
    expect((await r.listarAvisos(rosa)).some((a) => a.texto.includes('4'))).toBe(false)
  })
})
