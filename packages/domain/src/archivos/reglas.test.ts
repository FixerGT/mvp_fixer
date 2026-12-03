import { describe, expect, it } from 'vitest'
import { FIXO_CONFIG } from '../config/fixo.config'
import type { Solicitud } from '../solicitud/tipos'
import {
  archivoVencido,
  cierreDelServicio,
  puedeVerArchivo,
  revisarArchivo,
  type ArchivoGuardado,
} from './reglas'

const AHORA = '2026-11-30T15:00:00.000Z'
const s = { clienteId: 'c1', proveedorId: 'p1' }

describe('revisarArchivo', () => {
  it('acepta lo permitido y rechaza tipo, vacío o tamaño', () => {
    expect(revisarArchivo('foto_servicio', { tipoMime: 'image/webp', tamanoBytes: 50_000 }).ok).toBe(true)
    expect(revisarArchivo('foto_servicio', { tipoMime: 'image/png', tamanoBytes: 50_000 }).ok).toBe(false)
    expect(revisarArchivo('comprobante', { tipoMime: 'application/pdf', tamanoBytes: 0 })).toEqual({
      ok: false,
      mensaje: 'El archivo está vacío.',
    })
    const grande = revisarArchivo('comprobante', {
      tipoMime: 'application/pdf',
      tamanoBytes: 6 * 1024 * 1024,
    })
    expect(grande).toEqual({ ok: false, mensaje: 'El comprobante pesa más de 5 MB.' })
    expect(revisarArchivo('cv', { tipoMime: 'application/msword', tamanoBytes: 10 }).ok).toBe(true)
  })
})

describe('puedeVerArchivo', () => {
  it('fotos: cliente dueño, persona asignada y equipo', () => {
    const foto = { proposito: 'foto_servicio' as const }
    expect(puedeVerArchivo(foto, s, { tipo: 'cliente', id: 'c1' })).toBe(true)
    expect(puedeVerArchivo(foto, s, { tipo: 'proveedor', id: 'p1' })).toBe(true)
    expect(puedeVerArchivo(foto, s, { tipo: 'agente', id: 'u1' })).toBe(true)
    expect(puedeVerArchivo(foto, s, { tipo: 'cliente', id: 'c2' })).toBe(false)
    expect(puedeVerArchivo(foto, s, { tipo: 'proveedor', id: 'p2' })).toBe(false)
  })
  it('comprobante: cliente dueño y equipo; CV y DPI: solo el equipo', () => {
    expect(puedeVerArchivo({ proposito: 'comprobante' }, s, { tipo: 'cliente', id: 'c1' })).toBe(true)
    expect(puedeVerArchivo({ proposito: 'comprobante' }, s, { tipo: 'proveedor', id: 'p1' })).toBe(
      false,
    )
    expect(puedeVerArchivo({ proposito: 'cv' }, null, { tipo: 'admin', id: 'u1' })).toBe(true)
    expect(puedeVerArchivo({ proposito: 'cv' }, null, { tipo: 'cliente', id: 'c1' })).toBe(false)
    expect(puedeVerArchivo({ proposito: 'dpi' }, null, { tipo: 'proveedor', id: 'p1' })).toBe(false)
  })
})

describe('archivoVencido', () => {
  const base: ArchivoGuardado = {
    id: 'a1',
    proposito: 'foto_servicio',
    solicitudId: 's1',
    creadoEn: '2026-10-01T15:00:00.000Z',
    vinculadoEn: '2026-10-01T15:00:00.000Z',
  }
  const cerrada = (en: string) =>
    ({
      estado: 'cerrada',
      historial: [{ estado: 'cerrada', en, por: { tipo: 'sistema', id: 's', nombre: 'S' } }],
    }) as Pick<Solicitud, 'estado' | 'historial'>

  it('sin usar: a las 24 horas', () => {
    const suelto = { ...base, vinculadoEn: null, creadoEn: '2026-11-29T14:00:00.000Z' }
    expect(archivoVencido(suelto, null, AHORA, FIXO_CONFIG)).toBe(true)
    const reciente = { ...suelto, creadoEn: '2026-11-30T14:00:00.000Z' }
    expect(archivoVencido(reciente, null, AHORA, FIXO_CONFIG)).toBe(false)
  })
  it('fotos: 30 días después de cerrar; con el servicio abierto o en reclamo, no', () => {
    expect(archivoVencido(base, cerrada('2026-10-30T14:00:00.000Z'), AHORA, FIXO_CONFIG)).toBe(true)
    expect(archivoVencido(base, cerrada('2026-11-15T14:00:00.000Z'), AHORA, FIXO_CONFIG)).toBe(false)
    const reclamo = { estado: 'en_disputa', historial: [] } as unknown as Pick<
      Solicitud,
      'estado' | 'historial'
    >
    expect(archivoVencido(base, reclamo, AHORA, FIXO_CONFIG)).toBe(false)
  })
  it('DPI: 30 días después de subirlo; comprobantes y CV se quedan', () => {
    expect(archivoVencido({ ...base, proposito: 'dpi' }, null, AHORA, FIXO_CONFIG)).toBe(true)
    expect(archivoVencido({ ...base, proposito: 'comprobante' }, null, AHORA, FIXO_CONFIG)).toBe(false)
    expect(archivoVencido({ ...base, proposito: 'cv' }, null, AHORA, FIXO_CONFIG)).toBe(false)
  })
  it('cierreDelServicio: solo cerrada o cancelada', () => {
    expect(cierreDelServicio(cerrada('2026-11-01T00:00:00.000Z'))).toBe('2026-11-01T00:00:00.000Z')
    expect(cierreDelServicio({ estado: 'asignada', historial: [] })).toBeNull()
  })
})
