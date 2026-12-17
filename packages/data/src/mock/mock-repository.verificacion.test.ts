import type { Actor, FotoServicio } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { MockRepository } from './mock-repository'
import { crearSemilla } from './semilla'

const AHORA = '2026-11-28T15:00:00.000Z'
const archivo = { nombre: 'b.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }

const foto = (momento: 'fachada' | 'antes' | 'despues', id: string, en: string): FotoServicio => ({
  id,
  momento,
  tomadaEn: en,
  tipoMime: 'image/jpeg',
  miniatura: 'x',
})

describe('mock verificación', () => {
  it('vence la ventana al consultar solicitudes', async () => {
    const llegadaEn = '2026-11-28T14:30:00.000Z'
    const salidaEn = '2026-11-28T18:40:00.000Z'
    const ventana = '2026-11-30T18:40:00.000Z'
    const despues = '2026-11-30T18:40:01.000Z'
    const semilla = crearSemilla()
    const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía' }
    const proveedor: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa' }
    const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
    const hogarId = 'h1'

    semilla.clientes = [{ id: 'c1', nombre: 'Ana', telefono: '55551234', correo: null }]
    semilla.hogares = [
      {
        id: hogarId,
        clienteId: 'c1',
        alias: 'Casa',
        tipo: 'casa',
        habitaciones: 2,
        banos: 1,
        niveles: 1,
        mascotas: false,
        ubicacion: { municipioId: 'mixco', zona: 7 },
        privado: {
          direccion: '5a av',
          referencias: '',
          acceso: { tipo: 'directo', instrucciones: '' },
          coordenadas: { lat: 14.63, lng: -90.51 },
          personasDeConfianza: [],
        },
        archivada: false,
        creadaEn: llegadaEn,
        actualizadaEn: llegadaEn,
      },
    ]

    let ahora = '2026-11-28T14:00:00.000Z'
    const almacen = almacenEnMemoria()
    almacen.escribir(JSON.stringify(semilla))
    const r = new MockRepository({
      almacen,
      semilla: () => semilla,
      // La hora la pone el servidor: el reloj avanza con el servicio.
      reloj: () => ahora,
    })

    const creada = await r.crearSolicitud(
      {
        idempotencyKey: 'a0b1c2d3-e4f5-6789-a012-3456789abcde',
        hogarId,
        items: [{ servicioId: 'express', cantidad: 1 }],
        fecha: '2026-11-28',
        turno: 'manana',
        metodoPago: 'tarjeta',
        aceptaPrivacidad: true,
      },
      cliente,
    )
    if (!creada.ok) throw new Error(creada.error.mensaje)
    let id = creada.valor.id
    let paso = await r.ejecutar(id, { tipo: 'cotizar', montoCentavos: 30_000, detalle: 'Limpieza básica' }, agente)
    if (!paso.ok) throw new Error(paso.error.mensaje)
    paso = await r.ejecutar(id, { tipo: 'aceptar_cotizacion', version: 1 }, cliente)
    paso = await r.ejecutar(id, { tipo: 'subir_comprobante', archivo }, cliente)
    paso = await r.ejecutar(id, { tipo: 'verificar_comprobante' }, agente)
    const verificada = await r.verificarHogar(hogarId, { metodo: 'llamada', nota: '' }, agente)
    if (!verificada.ok) throw new Error(verificada.error.mensaje)
    paso = await r.ejecutar(id, { tipo: 'asignar', proveedorId: 'p-rosa' }, agente)
    if (!paso.ok) throw new Error(paso.error.mensaje)
    ahora = llegadaEn
    const codigos = await r.codigosDeLlegada(id, cliente)
    if (!codigos) throw new Error('El cliente debía ver sus códigos el día del servicio')
    paso = await r.ejecutar(
      id,
      {
        tipo: 'registrar_llegada',
        en: llegadaEn,
        foto: foto('fachada', 'f1', llegadaEn),
        presencial: { metodo: 'codigo', valor: codigos.codigo },
      },
      proveedor,
    )
    if (!paso.ok) throw new Error(paso.error.mensaje)
    for (const fid of ['a1', 'a2', 'a3', 'd1', 'd2', 'd3']) {
      await r.ejecutar(
        id,
        {
          tipo: 'subir_foto',
          momento: fid.startsWith('a') ? 'antes' : 'despues',
          foto: foto(fid.startsWith('a') ? 'antes' : 'despues', fid, llegadaEn),
        },
        proveedor,
      )
    }
    ahora = salidaEn
    paso = await r.ejecutar(id, { tipo: 'registrar_salida', en: salidaEn }, proveedor)
    if (!paso.ok) throw new Error(paso.error.mensaje)

    const estado = {
      ...JSON.parse(almacen.leer()!) as ReturnType<typeof crearSemilla>,
    }
    estado.solicitudes[0] = {
      ...paso.valor,
      verificacion: { ...paso.valor.verificacion, ventanaHasta: ventana },
      estado: 'finalizada',
    }
    almacen.escribir(JSON.stringify(estado))

    const r2 = new MockRepository({ almacen, semilla: () => semilla, reloj: () => despues })
    const lista = await r2.listarSolicitudes()
    expect(lista[0]?.estado).toBe('cerrada')
    expect(lista[0]?.verificacion.confirmacion?.por).toBe('automatica')
  })

  it('obtenerHogarPara registra vio_direccion para el equipo', async () => {
    const semilla = crearSemilla()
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
        ubicacion: { municipioId: 'mixco', zona: 7 },
        privado: {
          direccion: '5a av',
          referencias: '',
          acceso: { tipo: 'directo', instrucciones: '' },
          coordenadas: null,
          personasDeConfianza: [],
        },
        archivada: false,
        creadaEn: AHORA,
        actualizadaEn: AHORA,
      },
    ]
    const r = new MockRepository({
      almacen: almacenEnMemoria(),
      semilla: () => semilla,
      reloj: () => AHORA,
    })
    await r.obtenerHogarPara('h1', null, { tipo: 'agente', id: 'u-lucia' })
    const bit = await r.bitacora({ entidadId: 'h1' })
    expect(bit.some((e) => e.accion === 'vio_direccion')).toBe(true)
  })
})