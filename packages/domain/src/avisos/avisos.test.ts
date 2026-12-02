import { describe, expect, it } from 'vitest'
import { crearSolicitud } from '../solicitud/maquina'
import type { Actor, EventoBitacora, Solicitud } from '../solicitud/tipos'
import { AVISOS_PARA_ENVIAR, TIPOS_AVISO, avisoParaCliente, avisosDelCliente, avisosSinLeer } from './avisos'

const AHORA = '2026-11-29T16:00:00.000Z' // domingo 29, 10:00 en Guatemala
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana López' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía Pérez' }
const rosa: Actor = { tipo: 'proveedor', id: 'p1', nombre: 'Rosa Méndez' }
const sistema: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }

function solicitud(id: string, clienteId = 'c1'): Solicitud {
  const { solicitud: s } = crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id, codigo: `FX-${id}`, token: `tok-${id}` },
    {
      actor: cliente,
      ahora: AHORA,
      clienteId,
      hogarSnapshot: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, municipioId: 'mixco', zona: 7 },
    },
  )
  return {
    ...s,
    proveedorId: 'p1',
    verificacion: { ...s.verificacion, ventanaHasta: '2026-12-01T18:30:00.000Z' },
  }
}

let n = 0
const evento = (
  entidadId: string,
  accion: string,
  actor: Actor,
  despues: Record<string, unknown> | null = null,
  en = AHORA,
): EventoBitacora => ({ id: `ev-${++n}`, en, actor, accion, entidad: 'solicitud', entidadId, antes: null, despues })

const nombres = (id: string) => (id === 'p1' ? 'Rosa Méndez' : id === 'p2' ? 'Marta Coyoy' : null)

describe('avisos del cliente', () => {
  it('cada paso que hace Fixer o el personal se vuelve un aviso con enlace', () => {
    const s = solicitud('1')
    const casos: Array<[string, Actor, Record<string, unknown> | null, string, RegExp, string]> = [
      ['cotizar', agente, null, 'cotizacion_lista', /Tu precio está listo/, '/mi-hogar/servicios/1'],
      ['verificar_comprobante', agente, null, 'pago_verificado', /Verificamos tu pago/, '/mi-hogar/servicios/1'],
      ['rechazar_comprobante', agente, null, 'pago_rechazado', /No pudimos verificar/, '/mi-hogar/servicios/1'],
      ['asignar', agente, { proveedorId: 'p1' }, 'persona_asignada', /^Rosa te atenderá$/, '/mi-hogar/servicios/1'],
      ['salio_hacia_casa', rosa, null, 'en_camino', /^Rosa va en camino$/, '/mi-hogar/servicios/1'],
      ['llegada', rosa, null, 'llego', /^Rosa llegó a tu casa$/, '/mi-hogar/servicios/1'],
      ['salida', rosa, null, 'termino', /^Rosa terminó$/, '/mi-hogar/servicios/1'],
      ['ventana_vencida', sistema, null, 'recibo_listo', /recibo está listo/, '/mi-hogar/servicios/1/recibo'],
      ['confirmacion', cliente, null, 'recibo_listo', /recibo está listo/, '/mi-hogar/servicios/1/recibo'],
      ['disputa_resuelta', agente, null, 'reclamo_resuelto', /Resolvimos tu reclamo/, '/mi-hogar/servicios/1'],
      ['cancelar', agente, null, 'cancelada', /Cancelamos tu solicitud/, '/mi-hogar/servicios/1'],
      ['reprogramar', agente, { asignacion: 'se_mantiene' }, 'fecha_cambiada', /Cambiamos la fecha/, '/mi-hogar/servicios/1'],
    ]
    for (const [accion, actor, despues, tipo, titulo, ruta] of casos) {
      const a = avisoParaCliente(evento('1', accion, actor, despues), s, nombres, AHORA)
      expect(a, accion).toMatchObject({ tipo, ruta, solicitudId: '1', codigo: 'FX-1' })
      expect(a?.titulo, accion).toMatch(titulo)
    }
  })

  it('dice cuándo llega en palabras: «mañana, entre 08:00 y 12:00»', () => {
    const a = avisoParaCliente(evento('1', 'asignar', agente, { proveedorId: 'p1' }), solicitud('1'), nombres, AHORA)
    expect(a?.texto).toBe('Llega mañana, entre 08:00 y 12:00.')
  })

  it('lo que hace el propio cliente no le genera aviso, salvo lo que Fixer hace por eso', () => {
    const s = solicitud('1')
    expect(avisoParaCliente(evento('1', 'cancelar', cliente), s, nombres, AHORA)).toBeNull()
    expect(avisoParaCliente(evento('1', 'reprogramar', cliente, { asignacion: 'se_mantiene' }), s, nombres, AHORA)).toBeNull()
    expect(avisoParaCliente(evento('1', 'aceptar_cotizacion', cliente), s, nombres, AHORA)).toBeNull()
    const liberada = avisoParaCliente(
      evento('1', 'reprogramar', cliente, { asignacion: 'se_libera', proveedorAnteriorId: 'p1' }),
      { ...s, proveedorId: null },
      nombres,
      AHORA,
    )
    expect(liberada).toMatchObject({ tipo: 'persona_liberada', titulo: 'Rosa no puede en la nueva fecha' })
  })

  it('solo nombre de pila y sin datos sensibles (dirección, teléfonos, códigos)', () => {
    const s = { ...solicitud('1'), verificacion: { ...solicitud('1').verificacion, codigoLlegada: '4321' } }
    const avisos = ['asignar', 'salio_hacia_casa', 'llegada', 'salida'].map((a) =>
      avisoParaCliente(evento('1', a, rosa, { proveedorId: 'p1' }), s, nombres, AHORA),
    )
    const texto = JSON.stringify(avisos)
    expect(texto).not.toMatch(/Méndez|4321|5555|direcci/i)
  })

  it('lista solo los del cliente, del más nuevo al más viejo, con no leídos', () => {
    const mia = solicitud('1')
    const ajena = solicitud('2', 'otra')
    const bitacora = [
      evento('1', 'cotizar', agente, null, '2026-11-28T16:00:00.000Z'),
      evento('2', 'cotizar', agente, null, '2026-11-28T17:00:00.000Z'),
      evento('1', 'asignar', agente, { proveedorId: 'p1' }, '2026-11-28T18:00:00.000Z'),
      evento('1', 'aceptar_cotizacion', cliente, null, '2026-11-28T17:30:00.000Z'),
    ]
    const leidos = new Set([bitacora[0]!.id])
    const avisos = avisosDelCliente('c1', [mia, ajena], bitacora, nombres, leidos, AHORA)
    expect(avisos.map((a) => [a.tipo, a.leido])).toEqual([
      ['persona_asignada', false],
      ['cotizacion_lista', true],
    ])
    expect(avisosSinLeer(avisos)).toBe(1)
  })

  it('los avisos para enviar por WhatsApp o push son tipos conocidos', () => {
    for (const t of AVISOS_PARA_ENVIAR) expect(TIPOS_AVISO).toContain(t)
  })
})
