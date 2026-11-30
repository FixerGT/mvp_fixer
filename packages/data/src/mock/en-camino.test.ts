import { desplazar, type Actor, type FotoServicio, type Hogar } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

// 9:00 a. m. en Guatemala del día del servicio.
const AHORA = '2026-11-28T15:00:00.000Z'
const HOY = '2026-11-28'
const PIN = { lat: 14.63, lng: -90.6 }

const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía' }
const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa' }
const carmen: Actor = { tipo: 'proveedor', id: 'p-carmen', nombre: 'Carmen' }
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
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
    coordenadas: PIN,
    personasDeConfianza: [],
  },
  archivada: false,
  creadaEn: AHORA,
  actualizadaEn: AHORA,
}

function repo() {
  const almacen = almacenEnMemoria()
  const semilla = crearSemilla()
  semilla.clientes = [{ id: 'c1', nombre: 'Ana', telefono: '55551234', correo: null }]
  semilla.hogares = [casa]
  const r = new MockRepository({ almacen, semilla: () => semilla, reloj: () => AHORA })
  return { r, almacen }
}

async function asignada(r: MockRepository) {
  const creada = await r.crearSolicitud(
    {
      idempotencyKey: 'a0b1c2d3-e4f5-6789-a012-3456789abcde',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: HOY,
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    cliente,
  )
  if (!creada.ok) throw new Error(creada.error.mensaje)
  const id = creada.valor.id
  await r.verificarHogar('h1', { metodo: 'llamada', nota: '' }, agente)
  for (const [actor, accion] of [
    [agente, { tipo: 'cotizar', montoCentavos: 30_000, detalle: 'Limpieza básica' }],
    [cliente, { tipo: 'aceptar_cotizacion', version: 1 }],
    [cliente, { tipo: 'subir_comprobante', archivo }],
    [agente, { tipo: 'verificar_comprobante' }],
    [agente, { tipo: 'asignar', proveedorId: 'p-rosa' }],
  ] as const) {
    const p = await r.ejecutar(id, accion, actor)
    if (!p.ok) throw new Error(p.error.mensaje)
  }
  return id
}

const lejos = { ...desplazar(PIN, 2000, 0), precisionM: 15 }

describe('mock: "Voy en camino"', () => {
  it('sin "en camino" no se acepta ninguna ubicación', async () => {
    const { r } = repo()
    const id = await asignada(r)
    const p = await r.actualizarPosicion(id, lejos, rosa)
    expect(!p.ok && p.error.codigo).toBe('ESTADO_INVALIDO')
    expect(await r.posicionEnCamino(id, { tipo: 'cliente', id: 'c1' })).toBeNull()
  })

  it('la persona asignada sale, manda su ubicación y el cliente y el equipo ven la distancia', async () => {
    const { r } = repo()
    const id = await asignada(r)
    expect((await r.ejecutar(id, { tipo: 'marcar_en_camino' }, rosa)).ok).toBe(true)

    // Antes de la primera ubicación ya se sabe que va en camino.
    expect(await r.posicionEnCamino(id, { tipo: 'cliente', id: 'c1' })).toMatchObject({
      desde: AHORA,
      posicion: null,
    })

    expect((await r.actualizarPosicion(id, lejos, carmen)).ok).toBe(false)
    const p = await r.actualizarPosicion(id, lejos, rosa)
    expect(p.ok).toBe(true)

    const delCliente = await r.posicionEnCamino(id, { tipo: 'cliente', id: 'c1' })
    expect(delCliente?.vigente).toBe(true)
    expect(delCliente?.distanciaM).toBeGreaterThan(1990)
    expect(delCliente?.distanciaM).toBeLessThan(2010)
    expect(await r.posicionEnCamino(id, { tipo: 'agente', id: 'u-lucia' })).not.toBeNull()
    expect(await r.posicionEnCamino(id, { tipo: 'cliente', id: 'otro' })).toBeNull()
    expect(await r.posicionEnCamino(id, { tipo: 'proveedor', id: 'p-carmen' })).toBeNull()
  })

  it('solo guarda la última ubicación, nunca la escribe en la bitácora y la borra al llegar', async () => {
    const { r, almacen } = repo()
    const id = await asignada(r)
    await r.ejecutar(id, { tipo: 'marcar_en_camino' }, rosa)
    await r.actualizarPosicion(id, lejos, rosa)
    const cerca = { ...desplazar(PIN, 300, 0), precisionM: 10 }
    await r.actualizarPosicion(id, cerca, rosa)

    const estado = () => JSON.parse(almacen.leer()!) as { posicionesEnCamino?: Record<string, unknown> }
    expect(Object.keys(estado().posicionesEnCamino ?? {})).toEqual([id])
    expect(estado().posicionesEnCamino?.[id]).toMatchObject({ lat: cerca.lat, lng: cerca.lng })

    const eventos = await r.bitacora({ entidadId: id })
    expect(eventos.some((e) => e.accion === 'salio_hacia_casa')).toBe(true)
    const texto = JSON.stringify(eventos)
    expect(texto).not.toContain(String(cerca.lat))
    expect(texto).not.toContain(String(lejos.lat))

    const llego = await r.ejecutar(
      id,
      { tipo: 'registrar_llegada', en: AHORA, foto, ubicacion: { ...PIN, precisionM: 10 } },
      rosa,
    )
    expect(llego.ok).toBe(true)
    // La llegada se mide contra el pin de la casa.
    expect(llego.ok && llego.valor.verificacion.llegada?.ubicacion?.distanciaM).toBe(0)
    expect(estado().posicionesEnCamino).toEqual({})
    expect(await r.posicionEnCamino(id, { tipo: 'cliente', id: 'c1' })).toBeNull()
  })
})

describe('mock: pin de la casa', () => {
  it('mover el pin más de 100 m quita la verificación; la bitácora no guarda el pin', async () => {
    const { r } = repo()
    const v = await r.verificarHogar('h1', { metodo: 'llamada', nota: '' }, agente)
    expect(v.ok).toBe(true)
    const [h] = await r.listarHogares('c1')
    const cerca = await r.guardarHogar(
      { ...h!, privado: { ...h!.privado, coordenadas: desplazar(PIN, 30, 0) } },
      cliente,
    )
    expect(cerca.ok && cerca.valor.verificacion).toBeTruthy()
    const lejosCasa = desplazar(PIN, 500, 0)
    const movida = await r.guardarHogar(
      { ...h!, privado: { ...h!.privado, coordenadas: lejosCasa } },
      cliente,
    )
    expect(movida.ok && movida.valor.verificacion).toBeNull()
    const eventos = JSON.stringify(await r.bitacora({ entidadId: 'h1' }))
    expect(eventos).toContain('"pin":"fijado"')
    expect(eventos).not.toContain(String(lejosCasa.lat))
  })
})
