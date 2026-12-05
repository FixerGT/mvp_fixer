import { disponibilidadPorDefecto, lunesDeLaSemana, sumarDias, type Actor } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { almacenEnMemoria } from './almacen'
import { crearOperacionDemo } from './fixtures/operacion-demo'
import { MockRepository, type EstadoDemo } from './mock-repository'

// Miércoles 2 de diciembre de 2026, 10:00 en Guatemala. El día hábil siguiente es el jueves 3.
const AHORA = '2026-12-02T16:00:00.000Z'
const lucia: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa Méndez' }

async function mundo(cambiar?: (e: EstadoDemo) => void) {
  const demo = await crearOperacionDemo(AHORA)
  cambiar?.(demo.estado)
  let n = 0
  const r = new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => structuredClone(demo.estado),
    reloj: () => AHORA,
    generarId: () => `t-${++n}`,
  })
  return { r, ...demo }
}

describe('operación del equipo (mock)', () => {
  it('la semilla de operación queda como se espera', async () => {
    const { r, servicios, diaHabil } = await mundo()
    expect(diaHabil).toBe('2026-12-03')
    const estados = Object.fromEntries((await r.listarSolicitudes()).map((s) => [s.id, s.estado]))
    expect(estados[servicios.porAsignarSofia]).toBe('confirmada')
    expect(estados[servicios.asignadoSofia]).toBe('asignada')
    expect(estados[servicios.cotizadoDaniel]).toBe('cotizada')
    expect(estados[servicios.cerradoSofia]).toBe('cerrada')
    expect(estados[servicios.reclamoDaniel]).toBe('en_disputa')
    expect(estados[servicios.canceladoDaniel]).toBe('cancelada')
  })

  it('sugerencias: la favorita primero, con motivos; asignar la sugerida pasa por el dominio', async () => {
    const { r, servicios } = await mundo()
    const s = await r.sugerenciasAsignacion(servicios.porAsignarSofia, lucia)
    if (!s.ok) throw new Error(s.error.mensaje)
    expect(s.valor[0]).toMatchObject({ proveedorId: 'p-rosa', apta: true, favorita: true })
    expect(s.valor[0]!.motivos.map((m) => m.texto)).toEqual(
      expect.arrayContaining(['Trabaja en Mixco', 'Favorita del cliente']),
    )
    expect(JSON.stringify(s.valor)).not.toContain('55550101')
    // Julia ya tiene un servicio ese día (la tarde).
    const julia = s.valor.find((x) => x.proveedorId === 'p-julia')!
    expect(julia.cargaDelDia).toBe(1)
    expect(julia.motivos.map((m) => m.texto)).toContain('Ya tiene 1 servicio ese día')

    const asignada = await r.ejecutar(servicios.porAsignarSofia, { tipo: 'asignar', proveedorId: 'p-rosa' }, lucia)
    expect(asignada.ok && asignada.valor.proveedorId).toBe('p-rosa')
    // Ya no sugiere a Rosa para otro servicio en el mismo turno: choque.
    const otra = await r.sugerenciasAsignacion(servicios.porAsignarDaniel, lucia)
    if (!otra.ok) throw new Error(otra.error.mensaje)
    const rosaOtra = otra.valor.find((x) => x.proveedorId === 'p-rosa')!
    expect(rosaOtra.apta).toBe(false)
    expect(otra.valor[0]!.proveedorId).toBe('p-carmen')
  })

  it('sugerencias leen la disponibilidad guardada (pausa)', async () => {
    const { r, servicios } = await mundo((e) => {
      e.disponibilidades = { 'p-rosa': { ...disponibilidadPorDefecto('p-rosa', ['mixco'], AHORA), enPausa: true } }
    })
    const s = await r.sugerenciasAsignacion(servicios.porAsignarSofia, lucia)
    if (!s.ok) throw new Error(s.error.mensaje)
    const fila = s.valor.find((x) => x.proveedorId === 'p-rosa')!
    expect(fila.apta).toBe(false)
    expect(fila.motivos.map((m) => m.texto)).toContain('En pausa')
    // «Fixer elige» tampoco se la ofrece.
    const c = await r.candidatasParaOfrecer(servicios.porAsignarSofia, lucia)
    expect(c.ok && c.valor.map((x) => x.perfil.id)).not.toContain('p-rosa')
  })

  it('solo el equipo ve sugerencias, calendario, ficha y reportes', async () => {
    const { r, servicios, clientes } = await mundo()
    expect((await r.sugerenciasAsignacion(servicios.porAsignarSofia, rosa)).ok).toBe(false)
    expect((await r.calendarioDespacho({ desde: '2026-12-01', hasta: '2026-12-02' }, rosa)).ok).toBe(false)
    expect((await r.fichaCliente(clientes.sofia, rosa)).ok).toBe(false)
    const rep = await r.reporteOperacion({ desde: '2026-12-01', hasta: '2026-12-02', agrupacion: 'dia' }, rosa)
    expect(!rep.ok && rep.error.codigo).toBe('SIN_PERMISO')
    expect((await r.reenviarAviso(servicios.asignadoSofia, rosa)).ok).toBe(false)
    const noExiste = await r.sugerenciasAsignacion('nada', lucia)
    expect(!noExiste.ok && noExiste.error.codigo).toBe('NO_ENCONTRADA')
  })

  it('calendario: la semana, lo asignado por turno y lo que falta asignar', async () => {
    const { r, servicios, diaHabil } = await mundo()
    const lunes = lunesDeLaSemana(diaHabil)
    const cal = await r.calendarioDespacho({ desde: lunes, hasta: sumarDias(lunes, 6) }, lucia)
    if (!cal.ok) throw new Error(cal.error.mensaje)
    expect(cal.valor.fechas).toHaveLength(7)
    const julia = cal.valor.filas.find((f) => f.proveedor.id === 'p-julia')!
    const celda = julia.celdas.find((c) => c.fecha === diaHabil && c.turno === 'tarde')!
    expect(celda.servicios.map((s) => s.id)).toEqual([servicios.asignadoSofia])
    expect(cal.valor.porAsignar.map((p) => [p.solicitud.id, p.listaParaAsignar])).toEqual([
      [servicios.porAsignarSofia, true],
      [servicios.porAsignarDaniel, true],
      [servicios.cotizadoDaniel, false],
    ])
    // Sin secretos de llegada.
    expect(celda.servicios[0]!.verificacion.codigoLlegada).not.toMatch(/^\d{4}$/)
    const largo = await r.calendarioDespacho({ desde: '2026-01-01', hasta: '2026-03-01' }, lucia)
    expect(!largo.ok && largo.error.codigo).toBe('DATOS_INVALIDOS')
  })

  it('ficha del cliente: historial, gasto, calificación, reclamo y favorita, sin dirección ni bitácora', async () => {
    const { r, clientes, servicios } = await mundo()
    const antes = (await r.bitacora()).length
    const f = await r.fichaCliente(clientes.daniel, lucia)
    if (!f.ok) throw new Error(f.error.mensaje)
    expect(f.valor.cliente).toMatchObject({ nombre: 'Daniel Ortiz', telefono: '55559002', porTelefono: true })
    expect(f.valor.servicios).toHaveLength(4)
    expect(f.valor.resumen).toMatchObject({ cancelados: 1, gastoTotalCentavos: 400_00 + 300_00 })
    expect(f.valor.reclamos).toEqual([expect.objectContaining({ solicitudId: servicios.reclamoDaniel, abierto: true })])
    expect(f.valor.calificaciones.map((c) => c.estrellas)).toEqual([3])
    expect(JSON.stringify(f.valor)).not.toContain('Dirección de prueba')
    expect((await r.bitacora()).length).toBe(antes)

    const sofia = await r.fichaCliente(clientes.sofia, lucia)
    expect(sofia.ok && sofia.valor.favoritas).toEqual([expect.objectContaining({ nombre: 'Rosa Méndez' })])
    const nadie = await r.fichaCliente('nadie', lucia)
    expect(!nadie.ok && nadie.error.codigo).toBe('NO_ENCONTRADA')
  })

  it('reportes: ingresos, servicios, cancelaciones, reclamos, tiempo hasta asignar y calificación', async () => {
    const { r } = await mundo()
    const rep = await r.reporteOperacion({ desde: '2026-11-20', hasta: '2026-12-06', agrupacion: 'semana' }, lucia)
    if (!rep.ok) throw new Error(rep.error.mensaje)
    const t = rep.valor.totales
    // Pagados sin cancelar: 350 + 400 + 350 + 300 + 350.
    expect(t.ingresosCentavos).toBe(1750_00)
    expect(t.servicios).toBe(6)
    expect(t.cancelaciones).toBe(1)
    expect(t.reclamos).toBe(1)
    expect(t.calificacionPromedio).toBe(4)
    expect(t.asignadas).toBe(3)
    expect(t.minutosHastaAsignar).toBeGreaterThan(0)
    expect(rep.valor.periodos.map((p) => p.inicio)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30'])
    const malo = await r.reporteOperacion({ desde: '2026-12-06', hasta: '2026-11-20', agrupacion: 'dia' }, lucia)
    expect(!malo.ok && malo.error.codigo).toBe('DATOS_INVALIDOS')
  })

  it('reenviar el aviso: queda en la bandeja con el teléfono oculto y en la bitácora sin el texto', async () => {
    const { r, servicios } = await mundo()
    const a = await r.reenviarAviso(servicios.asignadoSofia, lucia)
    if (!a.ok) throw new Error(a.error.mensaje)
    expect(a.valor).toMatchObject({ tipo: 'persona_asignada', solicitudId: servicios.asignadoSofia })
    expect(a.valor.destino.telefono).toBe('••••••01')
    expect((await r.listarBandejaAvisos())[0]!.id).toBe(a.valor.id)
    const ev = (await r.bitacora({ entidadId: servicios.asignadoSofia }))[0]!
    expect(ev).toMatchObject({ accion: 'aviso_reenviado', despues: { tipo: 'persona_asignada' } })
    expect(JSON.stringify(ev)).not.toContain('55559001')

    const sinAviso = await r.reenviarAviso(servicios.porAsignarSofia, lucia)
    expect(!sinAviso.ok && sinAviso.error.codigo).toBe('ESTADO_INVALIDO')
  })
})
