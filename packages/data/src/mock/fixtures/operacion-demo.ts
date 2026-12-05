import {
  hoyEnGuatemala,
  sumarDias,
  diaDeLaSemana,
  type AccionInput,
  type Actor,
  type Hogar,
  type MunicipioId,
  type Solicitud,
  type TurnoId,
} from '@fixer/domain'
import { almacenEnMemoria } from '../almacen'
import { MockRepository, type EstadoDemo } from '../mock-repository'
import { crearSemilla } from '../semilla'

/**
 * Estado de prueba para la operación del equipo: dos clientes ficticios, servicios pasados
 * (cerrado, con reclamo y cancelado), dos pagados por asignar, uno asignado y uno cotizado.
 * Se arma con las acciones del dominio vía `MockRepository`; solo el cierre y el reclamo de los
 * servicios pasados se ponen a mano, para no simular llegada, fotos y salida.
 *
 * Lo usan las pruebas del paquete y las pruebas de navegador (se guarda en `localStorage`).
 */
export interface ServiciosOperacionDemo {
  /** Por asignar (pagados y con la casa verificada), mañana de `diaHabil`. */
  porAsignarSofia: string
  porAsignarDaniel: string
  /** Asignado a Julia, tarde de `diaHabil`. */
  asignadoSofia: string
  /** Cotizado, sin pagar: falta para asignar. */
  cotizadoDaniel: string
  cerradoSofia: string
  reclamoDaniel: string
  canceladoDaniel: string
}

export interface OperacionDemo {
  estado: EstadoDemo
  clientes: { sofia: string; daniel: string }
  servicios: ServiciosOperacionDemo
  /** Próximo día de lunes a sábado después de hoy. */
  diaHabil: string
}

const LUCIA: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }

function siguienteHabil(fecha: string): string {
  let f = sumarDias(fecha, 1)
  while (diaDeLaSemana(f) === 0) f = sumarDias(f, 1)
  return f
}

function hogar(id: string, clienteId: string, municipioId: MunicipioId, zona: number, ahora: string): Hogar {
  return {
    id,
    clienteId,
    alias: 'Casa',
    tipo: 'casa',
    habitaciones: 3,
    banos: 2,
    niveles: 1,
    mascotas: false,
    ubicacion: { municipioId, zona },
    privado: {
      direccion: 'Dirección de prueba',
      referencias: '',
      acceso: { tipo: 'directo', instrucciones: '' },
      coordenadas: null,
      personasDeConfianza: [],
    },
    archivada: false,
    creadaEn: ahora,
    actualizadaEn: ahora,
  }
}

/** `ahora`: ISO UTC. Las fechas salen de hoy en Guatemala. */
export async function crearOperacionDemo(ahora: string): Promise<OperacionDemo> {
  const hoy = hoyEnGuatemala(new Date(ahora))
  const haceDias = (d: number) => new Date(Date.parse(ahora) - d * 86_400_000).toISOString()
  let reloj = haceDias(10)
  let n = 0
  const almacen = almacenEnMemoria()
  const r = new MockRepository({
    almacen,
    semilla: crearSemilla,
    reloj: () => reloj,
    generarId: () => `op-${String(++n).padStart(4, '0')}`,
  })
  const ok = async <T>(p: Promise<{ ok: true; valor: T } | { ok: false; error: { mensaje: string } }>) => {
    const x = await p
    if (!x.ok) throw new Error(x.error.mensaje)
    return x.valor
  }
  const ejecutar = (id: string, a: AccionInput) => ok(r.ejecutar(id, a, LUCIA))

  const sofia = await ok(r.crearClientePorEquipo({ nombre: 'Sofía Morales', telefono: '55559001' }, LUCIA))
  const daniel = await ok(r.crearClientePorEquipo({ nombre: 'Daniel Ortiz', telefono: '55559002' }, LUCIA))
  const casaSofia = await ok(r.guardarHogar(hogar('op-casa-sofia', sofia.id, 'mixco', 7, reloj), LUCIA))
  const casaDaniel = await ok(r.guardarHogar(hogar('op-casa-daniel', daniel.id, 'guatemala', 10, reloj), LUCIA))
  await ok(r.verificarHogar(casaSofia.id, { metodo: 'llamada', nota: '' }, LUCIA))
  await ok(r.verificarHogar(casaDaniel.id, { metodo: 'llamada', nota: '' }, LUCIA))

  let clave = 0
  async function pedir(clienteId: string, hogarId: string, fecha: string, turno: TurnoId, extra = {}) {
    clave++
    const s = await ok(
      r.crearSolicitudPorEquipo(
        {
          idempotencyKey: `00000000-0000-4000-8000-${String(clave).padStart(12, '0')}`,
          clienteId,
          hogarId,
          items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
          fecha,
          turno,
          metodoPago: 'transferencia',
          ...extra,
        },
        LUCIA,
      ),
    )
    return s.id
  }
  async function pagada(id: string, monto: number) {
    await ejecutar(id, { tipo: 'cotizar', montoCentavos: monto, detalle: 'Limpieza básica' })
    await ejecutar(id, { tipo: 'aceptar_cotizacion', version: 1 })
    await ejecutar(id, {
      tipo: 'subir_comprobante',
      archivo: { nombre: 'pago.jpg', tipoMime: 'image/jpeg', tamanoBytes: 2048 },
    })
    await ejecutar(id, { tipo: 'verificar_comprobante' })
  }

  // Servicios pasados: pedidos hace 10 días.
  const cerradoSofia = await pedir(sofia.id, casaSofia.id, sumarDias(hoy, -7), 'manana')
  await pagada(cerradoSofia, 350_00)
  reloj = haceDias(9)
  await ejecutar(cerradoSofia, { tipo: 'asignar', proveedorId: 'p-rosa' })
  reloj = haceDias(10)
  const reclamoDaniel = await pedir(daniel.id, casaDaniel.id, sumarDias(hoy, -5), 'tarde')
  await pagada(reclamoDaniel, 400_00)
  reloj = haceDias(8)
  await ejecutar(reclamoDaniel, { tipo: 'asignar', proveedorId: 'p-carmen' })
  const canceladoDaniel = await pedir(daniel.id, casaDaniel.id, sumarDias(hoy, -4), 'manana')
  reloj = haceDias(6)
  await ejecutar(canceladoDaniel, { tipo: 'cancelar', motivo: 'El cliente viaja esa semana' })

  // Lo que viene: pedido hoy.
  reloj = ahora
  const diaHabil = siguienteHabil(hoy)
  const porAsignarSofia = await pedir(sofia.id, casaSofia.id, diaHabil, 'manana', { personaPreferidaId: 'p-rosa' })
  await pagada(porAsignarSofia, 350_00)
  const porAsignarDaniel = await pedir(daniel.id, casaDaniel.id, diaHabil, 'manana')
  await pagada(porAsignarDaniel, 300_00)
  const asignadoSofia = await pedir(sofia.id, casaSofia.id, diaHabil, 'tarde')
  await pagada(asignadoSofia, 350_00)
  await ejecutar(asignadoSofia, { tipo: 'asignar', proveedorId: 'p-julia' })
  const cotizadoDaniel = await pedir(daniel.id, casaDaniel.id, siguienteHabil(diaHabil), 'manana')
  await ejecutar(cotizadoDaniel, { tipo: 'cotizar', montoCentavos: 320_00, detalle: 'Limpieza básica' })

  // Cierre y reclamo de los pasados, a mano (sin llegada, fotos ni salida).
  const estado = JSON.parse(almacen.leer()!) as EstadoDemo
  const cliente = (id: string, nombre: string): Actor => ({ tipo: 'cliente', id, nombre })
  const marcar = (id: string, cambio: (s: Solicitud) => Solicitud) => {
    estado.solicitudes = estado.solicitudes.map((s) => (s.id === id ? cambio(s) : s))
  }
  const dia = (d: number) => `${sumarDias(hoy, -d)}T20:00:00.000Z`
  marcar(cerradoSofia, (s) => ({
    ...s,
    estado: 'cerrada',
    evaluacion: { estrellas: 5, comentario: 'Todo muy limpio', etiquetas: ['Puntual'], creadaEn: dia(7) },
    historial: [...s.historial, { estado: 'cerrada', en: dia(7), por: cliente(sofia.id, sofia.nombre) }],
  }))
  marcar(reclamoDaniel, (s) => ({
    ...s,
    estado: 'en_disputa',
    evaluacion: { estrellas: 3, comentario: '', etiquetas: [], creadaEn: dia(5) },
    disputa: {
      abiertaPor: cliente(daniel.id, daniel.nombre),
      en: dia(5),
      motivo: 'incompleto',
      detalle: 'Faltó limpiar la cocina',
      resolucion: null,
    },
    historial: [...s.historial, { estado: 'en_disputa', en: dia(5), por: cliente(daniel.id, daniel.nombre) }],
  }))
  estado.favoritas = { [sofia.id]: [{ proveedorId: 'p-rosa', desde: dia(7), solicitudId: cerradoSofia }] }

  return {
    estado,
    clientes: { sofia: sofia.id, daniel: daniel.id },
    servicios: {
      porAsignarSofia,
      porAsignarDaniel,
      asignadoSofia,
      cotizadoDaniel,
      cerradoSofia,
      reclamoDaniel,
      canceladoDaniel,
    },
    diaHabil,
  }
}
