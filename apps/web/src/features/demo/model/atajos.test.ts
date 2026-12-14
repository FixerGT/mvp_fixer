import { FIXO_CONFIG } from '@fixer/domain'
import { MockRepository, almacenEnMemoria, crearSemilla } from '@fixer/data'
import { describe, expect, it } from 'vitest'
import type { SesionFixer } from '@/features/acceso/hooks/use-sesion'
import {
  ATAJOS,
  MENSAJES_ATAJO,
  atajosDisponibles,
  ejecutarAtajo,
  sesionDe,
  turnoParaHoy,
  type DepsAtajo,
} from './atajos'
import { estadoRecorrido, ofertasDelRecorrido, servicioDelRecorrido } from './contexto'
import { palabrasProhibidas } from './lenguaje'
import { PERSONAS, PERSONAS_DEMO, type PersonaId } from './personas'

/** Lunes 30 nov, 9:00 en Guatemala: el turno de la mañana sigue abierto. */
const MANANA = new Date('2026-11-30T15:00:00Z')

function preparar(ahora = MANANA, modoPrueba = true) {
  let reloj = ahora
  const repo = new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(),
    reloj: () => reloj.toISOString(),
    config: { ...FIXO_CONFIG, modos: { ...FIXO_CONFIG.modos, disponibles: ['rapido', 'ofertas'] } },
  })
  const guardadas: Partial<Record<PersonaId, SesionFixer>> = {}
  const deps: DepsAtajo = {
    repo,
    modoPrueba,
    ahora: () => reloj,
    sesiones: {
      leer: (p) => guardadas[p] ?? null,
      guardar: (p, s) => void (guardadas[p] = s),
    },
  }
  return { repo, deps, guardadas, mover: (d: Date) => void (reloj = d) }
}

describe('Entrar como…', () => {
  it('entra con las cuentas de la semilla por teléfono y código', async () => {
    const { deps } = preparar()
    const esperado = {
      andrea: { tipo: 'equipo', id: 'u-andrea' },
      lucia: { tipo: 'equipo', id: 'u-lucia' },
      rosa: { tipo: 'proveedor', id: 'p-rosa' },
    } as const
    for (const [p, cuenta] of Object.entries(esperado)) {
      const r = await sesionDe(p as PersonaId, deps)
      expect(r, p).toMatchObject({ ok: true, sesion: cuenta, creada: false })
    }
  })

  it('a Gabriela le crea la cuenta con su casa y su pin si no la tiene', async () => {
    const { repo, deps } = preparar()
    expect((await estadoRecorrido(repo)).gabrielaConCuenta).toBe(false)

    const r = await sesionDe('gabriela', deps)
    expect(r).toMatchObject({ ok: true, creada: true, sesion: { tipo: 'cliente' } })
    if (!r.ok) return
    const cliente = await repo.obtenerCliente(r.sesion.id)
    expect(cliente).toMatchObject({ nombre: PERSONAS_DEMO.gabriela.nombre, telefono: '41230011' })
    const [casa] = await repo.listarHogares(r.sesion.id)
    expect(casa?.privado.coordenadas).not.toBeNull()

    const otra = await sesionDe('gabriela', deps)
    expect(otra).toMatchObject({ ok: true, creada: false, sesion: { id: r.sesion.id } })
  })

  it('reusa la sesión guardada: no gasta los códigos por hora del teléfono', async () => {
    const { deps } = preparar()
    for (let i = 0; i < 6; i++) {
      for (const p of PERSONAS)
        expect(await sesionDe(p, deps), `${p} #${i}`).toMatchObject({ ok: true })
    }
  })

  it('pide un código nuevo si la sesión guardada venció o la cuenta ya no existe', async () => {
    const { repo, deps, guardadas } = preparar()
    guardadas.andrea = { tipo: 'equipo', id: 'u-andrea', expiraEn: '2026-01-01T00:00:00.000Z' }
    guardadas.gabriela = { tipo: 'cliente', id: 'c-borrada', expiraEn: '2027-01-01T00:00:00.000Z' }
    const andrea = await sesionDe('andrea', deps)
    expect(andrea.ok && andrea.sesion.expiraEn > MANANA.toISOString()).toBe(true)
    const gabriela = await sesionDe('gabriela', deps)
    expect(gabriela.ok && gabriela.sesion.id).not.toBe('c-borrada')
    expect(gabriela.ok && (await repo.obtenerCliente(gabriela.sesion.id))).toBeTruthy()
  })

  it('sin modo de prueba no hay atajos ni se toca nada', async () => {
    expect(atajosDisponibles(false)).toEqual([])
    expect(atajosDisponibles(true)).toEqual(PERSONAS)
    const { repo, deps } = preparar(MANANA, false)
    expect(await sesionDe('andrea', deps)).toEqual({
      ok: false,
      mensaje: MENSAJES_ATAJO.sinModoPrueba,
    })
    for (const a of ATAJOS) {
      expect(await ejecutarAtajo(a, deps)).toEqual({
        ok: false,
        mensaje: MENSAJES_ATAJO.sinModoPrueba,
      })
    }
    expect(await repo.buscarClientes()).toEqual([])
    expect(await repo.bitacora()).toEqual([])
  })
})

describe('Hacerlo por mí', () => {
  it('lleva el servicio de la cuenta nueva a «Rosa va en camino», paso a paso', async () => {
    const { repo, deps, mover } = preparar()
    for (const a of ATAJOS) {
      const r = await ejecutarAtajo(a, deps)
      expect(r, `${a}: ${r.mensaje}`).toMatchObject({ ok: true })
      expect(palabrasProhibidas(r.mensaje)).toEqual([])
      // No hay servicio el mismo día: se pide para mañana y el recorrido sigue ese día.
      if (a === 'solicitar') mover(new Date('2026-12-01T15:00:00Z'))
    }

    const s = await servicioDelRecorrido(repo)
    expect(s).toMatchObject({
      estado: 'asignada',
      proveedorId: 'p-rosa',
      fecha: '2026-12-01',
      turno: 'manana',
    })
    expect(s?.enCamino).toBeTruthy()
    expect(await repo.verificacionHogar(s!.hogarId)).not.toBeNull()

    const gabriela = await sesionDe('gabriela', deps)
    if (!gabriela.ok) throw new Error(gabriela.mensaje)
    const visible = await repo.posicionEnCamino(s!.id, { tipo: 'cliente', id: gabriela.sesion.id })
    expect(visible?.posicion).not.toBeNull()
    // El código de llegada existe hoy para la clienta: Rosa puede llegar en vivo.
    const codigos = await repo.codigosDeLlegada(s!.id, {
      tipo: 'cliente',
      id: gabriela.sesion.id,
      nombre: PERSONAS_DEMO.gabriela.nombre,
    })
    expect(codigos).not.toBeNull()
  })

  it('repetir un atajo no duplica nada', async () => {
    const { repo, deps } = preparar()
    for (const a of ATAJOS) await ejecutarAtajo(a, deps)
    const antes = (await repo.bitacora()).length
    for (const a of ATAJOS.filter((x) => x !== 'en_camino')) {
      expect(await ejecutarAtajo(a, deps), a).toMatchObject({ ok: true })
    }
    // La del recorrido y la que Gabriela publica «Con ofertas».
    expect((await repo.listarSolicitudes()).length).toBe(2)
    expect((await repo.bitacora()).length).toBe(antes)
  })

  it('«Con ofertas»: publica, Rosa y Carmen ofertan y Gabriela elige la más barata', async () => {
    const { repo, deps } = preparar()
    for (const a of ATAJOS) await ejecutarAtajo(a, deps)
    const publicada = await ofertasDelRecorrido(repo)
    expect(publicada).toMatchObject({ modo: 'ofertas', estado: 'confirmada' })
    const elegida = publicada?.publicacion?.ofertas.find((o) => o.estado === 'elegida')
    expect(elegida).toMatchObject({ proveedorId: 'p-carmen', montoCentavos: 320_00 })
    // El servicio del recorrido sigue siendo el de Rosa.
    expect((await servicioDelRecorrido(repo))?.proveedorId).toBe('p-rosa')
  })

  it('fuera de orden devuelve el motivo del dominio y no cambia nada', async () => {
    const { repo, deps } = preparar()
    expect(await ejecutarAtajo('cotizar', deps)).toEqual({
      ok: false,
      mensaje: MENSAJES_ATAJO.sinServicio,
    })
    await ejecutarAtajo('solicitar', deps)
    await ejecutarAtajo('cotizar', deps)
    const antes = await servicioDelRecorrido(repo)
    const r = await ejecutarAtajo('asignar', deps)
    expect(r.ok).toBe(false)
    expect(r.mensaje.length).toBeGreaterThan(0)
    expect(await servicioDelRecorrido(repo)).toEqual(antes)
  })

  it('pide la limpieza en el turno de hoy que sigue abierto', () => {
    expect(turnoParaHoy(new Date('2026-11-30T15:00:00Z'))).toBe('manana') // 9:00
    expect(turnoParaHoy(new Date('2026-11-30T19:30:00Z'))).toBe('tarde') // 13:30
  })
})
