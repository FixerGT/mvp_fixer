import {
  FIXO_CONFIG,
  SERVICIOS_INICIALES,
  aplicar,
  crearSolicitud,
  nuevaSolicitudSchema,
  type Accion,
  type Actor,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { agendaProveedora, equipoHoy } from './agenda'
import {
  contarActivas,
  contarPorEstado,
  ingresosVerificados,
  lugarCorto,
  primerNombre,
  promedioEstrellas,
  proximosServicios,
} from './resumen'

const LUCIA: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const CLIENTE: Actor = { tipo: 'cliente', id: 'c', nombre: 'Cliente' }
const prov = (id: string, nombre: string, tel: string): Proveedor => ({
  id,
  nombre,
  telefono: tel,
  municipios: ['mixco'],
  activo: true,
  foto: null,
  identidadVerificadaEn: null,
  reclamosPerdidos: 0,
})
const ROSA = prov('p-rosa', 'Rosa Méndez', '55010101')
const MARTA = prov('p-marta', 'Marta Coyoy', '55020202')

let n = 0
/** Arma una solicitud real con las reglas del dominio, aplicando los pasos en orden. */
function hacer(
  fecha: string,
  turno: 'manana' | 'tarde',
  pasos: Array<[Actor, Accion]> = [],
  proveedores: Proveedor[] = [ROSA, MARTA],
): Solicitud {
  n++
  const datos = nuevaSolicitudSchema.parse({
    idempotencyKey: crypto.randomUUID(),
    hogarId: 'h1',
    items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
    fecha,
    turno,
    metodoPago: 'transferencia',
    aceptaPrivacidad: true,
  })
  let s = crearSolicitud(
    datos,
    { id: `s${n}`, codigo: `FX-${String(n).padStart(4, '0')}`, token: `t${n}` },
    {
      actor: CLIENTE,
      ahora: '2026-11-20T15:00:00.000Z',
      clienteId: 'c1',
      hogarSnapshot: {
        tipo: 'casa',
        habitaciones: 2,
        banos: 1,
        niveles: 1,
        mascotas: false,
        municipioId: 'mixco',
        zona: 4,
      },
    },
  ).solicitud
  s = {
    ...s,
    cliente: { nombre: 'Ana Morales', telefono: '55551234' },
    municipioId: 'mixco',
    zona: 4,
    direccion: '5a avenida 10-20',
  }
  const hechas: Solicitud[] = []
  for (const [actor, accion] of pasos) {
    const r = aplicar(s, accion, {
      actor,
      ahora: '2026-11-21T15:00:00.000Z',
      config: FIXO_CONFIG,
      solicitudes: hechas,
      proveedores,
      servicios: SERVICIOS_INICIALES,
      hogarVerificado: true,
    })
    if (!r.ok) throw new Error(r.error.mensaje)
    s = r.valor.solicitud
  }
  return s
}

const archivo = { nombre: 'boleta.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 1000 }
const hastaPagada = (monto: number): Array<[Actor, Accion]> => [
  [LUCIA, { tipo: 'cotizar', montoCentavos: monto * 100, detalle: 'Básica' }],
  [CLIENTE, { tipo: 'aceptar_cotizacion', version: 1 }],
  [CLIENTE, { tipo: 'subir_comprobante', archivo }],
  [LUCIA, { tipo: 'verificar_comprobante' }],
]
const asignada = (fecha: string, turno: 'manana' | 'tarde', p = 'p-rosa', monto = 300) =>
  hacer(fecha, turno, [...hastaPagada(monto), [LUCIA, { tipo: 'asignar', proveedorId: p }]])
const enCurso = (fecha: string, turno: 'manana' | 'tarde', p = 'p-rosa', monto = 300) => ({
  ...asignada(fecha, turno, p, monto),
  estado: 'en_curso' as const,
})

describe('contarPorEstado', () => {
  it('devuelve todos los estados, también los que están en cero', () => {
    const c = contarPorEstado([hacer('2026-12-01', 'manana'), asignada('2026-12-02', 'tarde')])
    expect(Object.keys(c).length).toBeGreaterThanOrEqual(8)
    expect(c.solicitada).toBe(1)
    expect(c.asignada).toBe(1)
    expect(c.cerrada).toBe(0)
  })

  it('contarActivas excluye cerradas y canceladas', () => {
    const cancelada = hacer('2026-12-01', 'manana', [
      [CLIENTE, { tipo: 'cancelar', motivo: 'Ya no lo necesito' }],
    ])
    expect(
      contarActivas([hacer('2026-12-01', 'tarde'), asignada('2026-12-02', 'tarde'), cancelada]),
    ).toBe(2)
  })
})

describe('ingresosVerificados', () => {
  it('suma solo lo que tiene el pago verificado, en centavos', () => {
    const verificada = asignada('2026-12-01', 'manana', 'p-rosa', 650)
    const revision = hacer('2026-12-02', 'manana', hastaPagada(800).slice(0, 3))
    const sinPagar = hacer('2026-12-03', 'manana', [
      [LUCIA, { tipo: 'cotizar', montoCentavos: 90000, detalle: 'Mudanza' }],
    ])
    expect(ingresosVerificados([verificada, revision, sinPagar])).toBe(65000)
  })

  it('usa la cotización vigente, no la primera', () => {
    const s = hacer('2026-12-01', 'manana', [
      [LUCIA, { tipo: 'cotizar', montoCentavos: 45000, detalle: 'Profunda' }],
      [LUCIA, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Ajuste' }],
      [CLIENTE, { tipo: 'aceptar_cotizacion', version: 2 }],
      [CLIENTE, { tipo: 'subir_comprobante', archivo }],
      [LUCIA, { tipo: 'verificar_comprobante' }],
    ])
    expect(ingresosVerificados([s])).toBe(35000)
  })

  it('no cuenta las canceladas aunque el pago estuviera verificado', () => {
    const s = hacer('2026-12-01', 'manana', [
      ...hastaPagada(500),
      [LUCIA, { tipo: 'cancelar', motivo: 'Sin cobertura ese día' }],
    ])
    expect(ingresosVerificados([s])).toBe(0)
  })

  it('sin solicitudes es cero', () => {
    expect(ingresosVerificados([])).toBe(0)
  })
})

describe('promedioEstrellas', () => {
  const evaluada = (e: 1 | 2 | 3 | 4 | 5) => ({
    ...asignada('2026-12-01', 'manana'),
    estado: 'cerrada' as const,
    evaluacion: { estrellas: e, comentario: '', creadaEn: '2026-11-21T15:00:00.000Z' },
  })

  it('promedia con un decimal y cuenta las evaluaciones', () => {
    expect(
      promedioEstrellas([evaluada(5), evaluada(4), evaluada(4), hacer('2026-12-01', 'tarde')]),
    ).toEqual({
      promedio: 4.3,
      total: 3,
    })
  })

  it('sin evaluaciones no hay promedio', () => {
    expect(promedioEstrellas([hacer('2026-12-01', 'tarde')])).toEqual({ promedio: null, total: 0 })
  })
})

describe('proximosServicios', () => {
  it('toma solo asignadas y en curso, por fecha y turno, y limita a 5', () => {
    const lista = [
      asignada('2026-12-05', 'manana', 'p-rosa'),
      asignada('2026-12-02', 'tarde', 'p-rosa'),
      asignada('2026-12-02', 'manana', 'p-marta'),
      enCurso('2026-12-01', 'manana', 'p-marta'),
      asignada('2026-12-09', 'manana', 'p-rosa'),
      asignada('2026-12-04', 'tarde', 'p-marta'),
      hacer('2026-11-30', 'manana'),
    ]
    const r = proximosServicios(lista)
    expect(r).toHaveLength(5)
    expect(r.map((s) => `${s.fecha} ${s.turno}`)).toEqual([
      '2026-12-01 manana',
      '2026-12-02 manana',
      '2026-12-02 tarde',
      '2026-12-04 tarde',
      '2026-12-05 manana',
    ])
    expect(r.every((s) => s.estado === 'asignada' || s.estado === 'en_curso')).toBe(true)
  })

  it('no modifica la lista original', () => {
    const lista = [asignada('2026-12-05', 'manana'), asignada('2026-12-02', 'manana', 'p-marta')]
    const copia = [...lista]
    proximosServicios(lista)
    expect(lista).toEqual(copia)
  })
})

describe('equipoHoy', () => {
  const hoy = '2026-11-28'
  it('agrupa por proveedora lo que tiene hoy, sin canceladas ni otros días', () => {
    const cancelada = hacer(hoy, 'tarde', [
      ...hastaPagada(300),
      [LUCIA, { tipo: 'asignar', proveedorId: 'p-rosa' }],
      [LUCIA, { tipo: 'cancelar', motivo: 'Reprogramó la clienta' }],
    ])
    const r = equipoHoy(
      [
        asignada(hoy, 'tarde', 'p-rosa'),
        enCurso(hoy, 'manana', 'p-rosa'),
        asignada('2026-11-29', 'manana', 'p-marta'),
        cancelada,
      ],
      [ROSA, MARTA],
      hoy,
    )
    expect(r.map((g) => g.proveedor.id)).toEqual(['p-rosa'])
    expect(r[0]!.servicios.map((s) => s.turno)).toEqual(['manana', 'tarde'])
  })

  it('sin servicios hoy devuelve lista vacía', () => {
    expect(equipoHoy([asignada('2026-11-29', 'manana')], [ROSA, MARTA], hoy)).toEqual([])
  })
})

describe('agendaProveedora', () => {
  const hoy = '2026-11-28'
  it('agrupa por día desde hoy y deja fuera lo pasado, lo cancelado y lo de otras personas', () => {
    const lista = [
      asignada('2026-11-26', 'manana', 'p-rosa'),
      asignada(hoy, 'tarde', 'p-rosa'),
      asignada('2026-11-30', 'manana', 'p-rosa'),
      asignada('2026-11-30', 'tarde', 'p-rosa'),
      asignada('2026-11-30', 'manana', 'p-marta'),
    ]
    const r = agendaProveedora(lista, 'p-rosa', hoy)
    expect(r.map((d) => d.fecha)).toEqual([hoy, '2026-11-30'])
    expect(r[1]!.servicios.map((s) => s.turno)).toEqual(['manana', 'tarde'])
  })

  it('un servicio en curso sigue en la agenda aunque su fecha haya pasado', () => {
    const r = agendaProveedora([enCurso('2026-11-27', 'tarde', 'p-rosa')], 'p-rosa', hoy)
    expect(r).toHaveLength(1)
    expect(r[0]!.fecha).toBe('2026-11-27')
  })

  it('sin servicios devuelve lista vacía', () => {
    expect(agendaProveedora([], 'p-rosa', hoy)).toEqual([])
  })
})

describe('textos cortos', () => {
  it('lugarCorto incluye la zona solo cuando existe', () => {
    expect(lugarCorto(hacer('2026-12-01', 'manana'))).toBe('Mixco, zona 4')
    expect(
      lugarCorto({ ...hacer('2026-12-01', 'manana'), zona: null, municipioId: 'fraijanes' }),
    ).toBe('Fraijanes')
  })

  it('primerNombre toma la primera palabra', () => {
    expect(primerNombre('Rosa Méndez')).toBe('Rosa')
    expect(primerNombre('  Flor Ixchel Tzul ')).toBe('Flor')
  })
})
