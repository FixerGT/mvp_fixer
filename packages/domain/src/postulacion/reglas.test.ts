import { describe, expect, it } from 'vitest'
import {
  POSTULANTE_WEB,
  agregarNotaPostulacion,
  crearPostulacion,
  decidirVerificacion,
  estadoPropioDe,
  TRANSICIONES_POSTULACION,
  aleatorioReferencia,
  moverPostulacion,
  nuevaPostulacionSchema,
  proveedorDesdePostulacion,
  puedeMover,
  referenciaPostulacion,
} from './reglas'
import { verificacionAprobada } from '../personal/verificacion-personal'
import type { Postulacion } from './tipos'
import type { Actor } from '../solicitud/tipos'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const CLAVE = '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f'
const admin: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea' }
const ahora = '2026-11-29T05:00:00.000Z'

function postulacionBase(overrides: Partial<Postulacion> = {}): Postulacion {
  return {
    id: 'post-1',
    referencia: 'PO-261129-ABCD',
    creadaEn: ahora,
    actualizadaEn: ahora,
    etapa: 'nueva',
    nombre: 'María García',
    telefono: '55010001',
    correo: null,
    municipioId: 'mixco',
    experiencia: 'Más de 5 años',
    disponibilidad: ['Mañana 8:00–12:00'],
    sobreTi: 'Tengo experiencia en limpieza de casas y apartamentos.',
    cv: null,
    privacidadAceptadaEn: ahora,
    notas: [],
    historial: [],
    motivoRechazo: null,
    proveedorId: null,
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// nuevaPostulacionSchema
// ---------------------------------------------------------------------------

describe('nuevaPostulacionSchema', () => {
  it('valida correctamente una postulación válida', () => {
    const r = nuevaPostulacionSchema.safeParse({
      idempotencyKey: CLAVE,
      nombre: 'María García',
      telefono: '55010001',
      municipioId: 'mixco',
      experiencia: 'Más de 5 años',
      disponibilidad: ['Mañana 8:00–12:00'],
      sobreTi: 'Tengo experiencia en limpieza.',
      aceptaPrivacidad: true,
    })
    expect(r.success).toBe(true)
  })

  it('rechaza teléfono inválido', () => {
    const r = nuevaPostulacionSchema.safeParse({
      idempotencyKey: CLAVE,
      nombre: 'María García',
      telefono: '1234',
      municipioId: 'mixco',
      experiencia: '1 a 3 años',
      disponibilidad: ['Tarde 13:00–17:00'],
      sobreTi: 'Texto',
      aceptaPrivacidad: true,
    })
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.error.issues[0]?.path).toContain('telefono')
    }
  })

  it('rechaza sobreTi mayor a 500 chars', () => {
    const r = nuevaPostulacionSchema.safeParse({
      idempotencyKey: CLAVE,
      nombre: 'Ana',
      telefono: '55010002',
      municipioId: 'guatemala',
      experiencia: 'Menos de 1 año',
      disponibilidad: ['Fin de semana'],
      sobreTi: 'x'.repeat(501),
      aceptaPrivacidad: true,
    })
    expect(r.success).toBe(false)
  })

  it('rechaza cv mayor a 5 MB', () => {
    const r = nuevaPostulacionSchema.safeParse({
      idempotencyKey: CLAVE,
      nombre: 'Ana',
      telefono: '55010003',
      municipioId: 'guatemala',
      experiencia: '1 a 3 años',
      disponibilidad: ['Mañana 8:00–12:00'],
      sobreTi: 'Texto válido.',
      aceptaPrivacidad: true,
      cv: { nombreArchivo: 'cv.pdf', tipoMime: 'application/pdf', tamanoBytes: 6 * 1024 * 1024 },
    })
    expect(r.success).toBe(false)
  })

  it('rechaza privacidadAceptada = false', () => {
    const r = nuevaPostulacionSchema.safeParse({
      idempotencyKey: CLAVE,
      nombre: 'Ana',
      telefono: '55010004',
      municipioId: 'guatemala',
      experiencia: '3 a 5 años',
      disponibilidad: ['Tarde 13:00–17:00'],
      sobreTi: 'Texto.',
      aceptaPrivacidad: false,
    })
    expect(r.success).toBe(false)
  })

  it('acepta correo opcional como null', () => {
    const r = nuevaPostulacionSchema.safeParse({
      idempotencyKey: CLAVE,
      nombre: 'Ana López',
      telefono: '55010005',
      correo: null,
      municipioId: 'villa-nueva',
      experiencia: 'Menos de 1 año',
      disponibilidad: ['Mañana 8:00–12:00', 'Fin de semana'],
      sobreTi: 'Me gusta trabajar.',
      aceptaPrivacidad: true,
    })
    expect(r.success).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// referenciaPostulacion
// ---------------------------------------------------------------------------

describe('referenciaPostulacion', () => {
  it('genera el formato correcto PO-AAMMDD-XXXX', () => {
    const ref = referenciaPostulacion('2026-11-29', 'ABCD')
    expect(ref).toBe('PO-261129-ABCD')
  })

  it('filtra letras inválidas (I, O, minúsculas, números)', () => {
    // 'I' y 'O' no son válidas; se eliminan; quedan ABCD
    const ref = referenciaPostulacion('2026-01-15', 'AIBOCDI')
    // filtra I, O → queda ABCD (primeros 4 válidos)
    expect(ref).toBe('PO-260115-ABCD')
  })

  it('no contiene I ni O en el sufijo', () => {
    for (let i = 0; i < 20; i++) {
      const azar = aleatorioReferencia()
      const ref = referenciaPostulacion('2026-06-15', azar)
      const sufijo = ref.split('-')[2]
      expect(sufijo).not.toMatch(/[IO]/)
    }
  })
})

// ---------------------------------------------------------------------------
// puedeMover y TRANSICIONES_POSTULACION
// ---------------------------------------------------------------------------

describe('puedeMover', () => {
  it('permite nueva → en_revision', () => expect(puedeMover('nueva', 'en_revision')).toBe(true))
  it('permite nueva → rechazada', () => expect(puedeMover('nueva', 'rechazada')).toBe(true))
  it('permite en_revision → entrevista', () => expect(puedeMover('en_revision', 'entrevista')).toBe(true))
  it('permite en_revision → rechazada', () => expect(puedeMover('en_revision', 'rechazada')).toBe(true))
  it('permite entrevista → aprobada', () => expect(puedeMover('entrevista', 'aprobada')).toBe(true))
  it('permite entrevista → rechazada', () => expect(puedeMover('entrevista', 'rechazada')).toBe(true))
  it('bloquea nueva → aprobada', () => expect(puedeMover('nueva', 'aprobada')).toBe(false))
  it('bloquea aprobada → cualquiera', () => {
    for (const hacia of Object.keys(TRANSICIONES_POSTULACION) as (keyof typeof TRANSICIONES_POSTULACION)[]) {
      expect(puedeMover('aprobada', hacia)).toBe(false)
    }
  })
  it('bloquea rechazada → cualquiera', () => {
    for (const hacia of Object.keys(TRANSICIONES_POSTULACION) as (keyof typeof TRANSICIONES_POSTULACION)[]) {
      expect(puedeMover('rechazada', hacia)).toBe(false)
    }
  })
})

// ---------------------------------------------------------------------------
// moverPostulacion
// ---------------------------------------------------------------------------

describe('moverPostulacion', () => {
  it('mueve de nueva a en_revision correctamente', () => {
    const p = postulacionBase()
    const r = moverPostulacion(p, 'en_revision', { actor: admin, ahora })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.postulacion.etapa).toBe('en_revision')
    expect(r.valor.postulacion.historial).toHaveLength(1)
    expect(r.valor.evento.accion).toBe('mover_postulacion')
  })

  it('rechaza movimiento inválido', () => {
    const p = postulacionBase()
    const r = moverPostulacion(p, 'aprobada', { actor: admin, ahora })
    expect(r.ok).toBe(false)
  })

  it('exige motivo al rechazar', () => {
    const p = postulacionBase()
    const r = moverPostulacion(p, 'rechazada', { actor: admin, ahora })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/motivo/)
  })

  it('acepta rechazo con motivo', () => {
    const p = postulacionBase()
    const r = moverPostulacion(p, 'rechazada', {
      actor: admin,
      ahora,
      motivoRechazo: 'No cumple los requisitos de zona.',
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.postulacion.motivoRechazo).toBe('No cumple los requisitos de zona.')
  })

  it('agrega nota cuando se indica', () => {
    const p = postulacionBase()
    const r = moverPostulacion(p, 'en_revision', {
      actor: admin,
      ahora,
      nota: 'Perfil prometedor.',
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.postulacion.notas).toHaveLength(1)
    expect(r.valor.postulacion.notas[0]).toMatchObject({
      texto: 'Perfil prometedor.',
      etapa: 'en_revision',
    })
  })

  it('aprobación genera evento aprobar_postulacion', () => {
    const p = postulacionBase({ etapa: 'entrevista', verificacion: verificacionAprobada('u-andrea', ahora) })
    const r = moverPostulacion(p, 'aprobada', { actor: admin, ahora })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.evento.accion).toBe('aprobar_postulacion')
  })
})

// ---------------------------------------------------------------------------
// proveedorDesdePostulacion
// ---------------------------------------------------------------------------

describe('proveedorDesdePostulacion', () => {
  it('crea proveedor con datos de la postulación', () => {
    const p = postulacionBase({ municipioId: 'mixco' })
    const prov = proveedorDesdePostulacion(p, 'prov-nuevo-1', '2026-01-01T00:00:00.000Z')
    expect(prov.id).toBe('prov-nuevo-1')
    expect(prov.nombre).toBe('María García')
    expect(prov.telefono).toBe('55010001')
    expect(prov.municipios).toEqual(['mixco'])
    expect(prov.activo).toBe(true)
    expect(prov.identidadVerificadaEn).toBe('2026-01-01T00:00:00.000Z')
  })
})

describe('crearPostulacion y notas', () => {
  it('arma la postulación nueva con su evento, sin el teléfono en la bitácora', () => {
    const data = nuevaPostulacionSchema.parse({
      idempotencyKey: CLAVE,
      nombre: 'María García',
      telefono: '55010001',
      municipioId: 'mixco',
      experiencia: 'Más de 5 años',
      disponibilidad: ['Mañana 8:00–12:00'],
      sobreTi: 'Limpieza.',
      cv: { nombreArchivo: 'cv.pdf', tipoMime: 'application/pdf', tamanoBytes: 10, archivoId: 'a1' },
      aceptaPrivacidad: true,
    })
    const { postulacion, evento } = crearPostulacion(data, {
      id: 'p1',
      ahora,
      referencia: 'PO-261129-ABCD',
    })
    expect(postulacion.etapa).toBe('nueva')
    expect(postulacion.cv?.archivoId).toBe('a1')
    expect(postulacion.historial).toEqual([{ etapa: 'nueva', en: ahora, por: POSTULANTE_WEB }])
    expect(evento.despues).toEqual({
      referencia: 'PO-261129-ABCD',
      etapa: 'nueva',
      nombre: 'María García',
    })
    expect(JSON.stringify(evento)).not.toContain('55010001')
  })

  it('solo el equipo anota, y la nota no puede ir vacía', () => {
    const p = postulacionBase()
    const cliente: Actor = { tipo: 'cliente', id: 'c', nombre: 'C' }
    expect(agregarNotaPostulacion(p, 'Hola', { actor: cliente, ahora }).ok).toBe(false)
    const vacia = agregarNotaPostulacion(p, '   ', { actor: admin, ahora })
    expect(!vacia.ok && vacia.error.codigo).toBe('DATOS_INVALIDOS')
    const r = agregarNotaPostulacion(p, ' Llamar el lunes ', { actor: admin, ahora })
    expect(r.ok && r.valor.postulacion.notas).toEqual([
      { texto: 'Llamar el lunes', por: admin, en: ahora, etapa: 'nueva' },
    ])
  })

  it('una nota vieja se queda sin etapa; la nueva lleva la etapa de ese momento', () => {
    const p = postulacionBase({
      etapa: 'entrevista',
      notas: [{ texto: 'Antes', por: admin, en: ahora }],
    })
    const r = agregarNotaPostulacion(p, 'Ahora', { actor: admin, ahora })
    expect(r.ok && r.valor.postulacion.notas[0]).toEqual({ texto: 'Antes', por: admin, en: ahora })
    expect(r.ok && r.valor.postulacion.notas[1]?.etapa).toBe('entrevista')
  })

  it('quien se postuló solo ve referencia y etapa', () => {
    const p = postulacionBase({
      notas: [{ texto: 'Interna', por: admin, en: ahora, etapa: 'nueva' }],
      motivoRechazo: 'No sigue',
      cv: { nombreArchivo: 'cv.pdf', tipoMime: 'application/pdf', tamanoBytes: 10 },
    })
    const propio = estadoPropioDe([p])
    expect(propio).toEqual({
      nombre: 'María García',
      postulaciones: [{ referencia: 'PO-261129-ABCD', etapa: 'nueva', actualizadaEn: ahora }],
    })
    expect(JSON.stringify(propio)).not.toContain('55010001')
    expect(JSON.stringify(propio)).not.toContain('Interna')
    expect(JSON.stringify(propio)).not.toContain('cv.pdf')
  })
})

describe('verificación del personal en 7 puntos', () => {
  it('sin los 7 puntos aprobados no se puede aprobar', () => {
    const p = postulacionBase({ etapa: 'entrevista' })
    const r = moverPostulacion(p, 'aprobada', { actor: admin, ahora })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('DPI')
  })
  it('con 6 de 7 tampoco', () => {
    const v = verificacionAprobada('u-andrea', ahora)
    v.gafete = { ...v.gafete, estado: 'pendiente' }
    const r = moverPostulacion(postulacionBase({ etapa: 'entrevista', verificacion: v }), 'aprobada', { actor: admin, ahora })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain('Gafete')
  })
  it('aprobar referencias pide 2 confirmadas', () => {
    const r = decidirVerificacion(postulacionBase({ etapa: 'entrevista' }), 'referencias', { estado: 'aprobado', referenciasConfirmadas: 1 }, { actor: admin, ahora })
    expect(r.ok).toBe(false)
  })
  it('rechazar un punto pide el motivo', () => {
    const p = postulacionBase({ etapa: 'entrevista' })
    expect(decidirVerificacion(p, 'dpi', { estado: 'rechazado' }, { actor: admin, ahora }).ok).toBe(false)
    expect(decidirVerificacion(p, 'dpi', { estado: 'rechazado', nota: 'Foto borrosa' }, { actor: admin, ahora }).ok).toBe(true)
  })
  it('solo el equipo decide y queda en la bitácora', () => {
    const p = postulacionBase({ etapa: 'entrevista' })
    const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
    expect(decidirVerificacion(p, 'dpi', { estado: 'aprobado' }, { actor: cliente, ahora }).ok).toBe(false)
    const r = decidirVerificacion(p, 'dpi', { estado: 'aprobado' }, { actor: admin, ahora })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.valor.evento.accion).toBe('verificar_personal')
      expect(r.valor.postulacion.verificacion?.dpi.estado).toBe('aprobado')
    }
  })
  it('no se decide en una postulación ya cerrada', () => {
    const p = postulacionBase({ etapa: 'aprobada' })
    expect(decidirVerificacion(p, 'dpi', { estado: 'aprobado' }, { actor: admin, ahora }).ok).toBe(false)
  })
})
