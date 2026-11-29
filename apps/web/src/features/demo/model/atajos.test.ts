import { MockRepository, almacenEnMemoria, crearSemilla } from '@fixer/data'
import { hoyEnGuatemala } from '@fixer/domain'
import { describe, expect, it } from 'vitest'
import { ejecutarAtajo, type DepsAtajo } from './atajos'
import { solicitudNueva, visitaDeHoy } from './contexto'
import { GUION } from './guion'
import { palabrasProhibidas } from './lenguaje'

/** Repositorio de demo en memoria, con el reloj fijo, y una sesión de navegador falsa. */
function preparar(ahora = new Date()) {
  const repo = new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(ahora),
    reloj: () => ahora,
  })
  let sesion: string | null = null
  let personal: string | null = null
  const deps: DepsAtajo = {
    repo,
    sesion: { leer: () => sesion, guardar: (t) => void (sesion = t) },
    personal: { guardar: (p) => void (personal = p) },
    hoy: hoyEnGuatemala(ahora),
  }
  return { repo, deps, sesion: () => sesion, personal: () => personal }
}

const ahora = new Date('2026-11-29T15:00:00Z')

describe('atajos del recorrido', () => {
  it('recorren todo el guion de punta a punta', async () => {
    const { repo, deps, sesion, personal } = preparar(ahora)
    for (const paso of GUION) {
      if (!paso.atajo) continue
      const r = await ejecutarAtajo(paso.atajo, deps)
      expect(r, `${paso.id}: ${r.mensaje}`).toMatchObject({ ok: true })
      expect(palabrasProhibidas(r.mensaje)).toEqual([])
    }

    expect(sesion()).toBeTruthy()
    expect((await repo.clienteDeSesion(sesion()!))?.id).toBe('c-gabriela')
    expect(personal()).toBe('p-rosa')

    const todas = await repo.listarSolicitudes()
    const nueva = solicitudNueva(todas)!
    expect(nueva.estado).toBe('asignada')
    expect(nueva.proveedorId).toBe('p-rosa')
    expect(nueva.direccionVerificada?.metodo).toBe('llamada')
    // Pidió para la oficina: la dirección que no estaba verificada.
    expect(nueva.direccion).toMatch(/Géminis/)
    const cuenta = await repo.obtenerCliente('c-gabriela')
    expect(cuenta?.direcciones.every((d) => d.verificacion)).toBe(true)

    const visita = visitaDeHoy(todas)!
    expect(visita.estado).toBe('cerrada')
    expect(visita.llegada?.metodo).toBe('pin')
    expect(visita.llegada?.registradaPor?.id).toBe('p-rosa')
    expect(visita.evaluacion?.estrellas).toBe(5)
  })

  it('el código de llegada nunca queda en la bitácora', async () => {
    const { repo, deps } = preparar(ahora)
    const visita = visitaDeHoy(await repo.listarSolicitudes())!
    const codigos = await repo.codigosDeLlegada(visita.token)
    expect(codigos).not.toBeNull()
    await ejecutarAtajo('llegada', deps)
    const token = codigos!.contenidoQr.split(':').at(-1)!
    expect(JSON.stringify(await repo.bitacora())).not.toContain(token)
  })

  it('repetir un atajo no duplica nada', async () => {
    const { repo, deps } = preparar(ahora)
    await ejecutarAtajo('solicitar', deps)
    const antes = (await repo.listarSolicitudes()).length
    expect(await ejecutarAtajo('solicitar', deps)).toEqual({
      ok: true,
      mensaje: 'Gabriela ya pidió este servicio.',
    })
    expect(await repo.listarSolicitudes()).toHaveLength(antes)

    await ejecutarAtajo('cotizar', deps)
    expect(await ejecutarAtajo('cotizar', deps)).toEqual({
      ok: true,
      mensaje: 'Este paso ya estaba hecho.',
    })
    expect(solicitudNueva(await repo.listarSolicitudes())?.cotizaciones).toHaveLength(1)
  })

  it('entrar dos veces no pide otro código', async () => {
    const { deps } = preparar(ahora)
    expect((await ejecutarAtajo('entrar', deps)).mensaje).toMatch(/entró con el código \d{6}/)
    expect(await ejecutarAtajo('entrar', deps)).toEqual({
      ok: true,
      mensaje: 'Gabriela ya había entrado.',
    })
  })

  it('fuera de orden explica qué falta sin romper nada', async () => {
    const { repo, deps } = preparar(ahora)
    expect(await ejecutarAtajo('cotizar', deps)).toEqual({
      ok: false,
      mensaje: 'Primero Gabriela tiene que pedir el servicio (paso 3).',
    })
    await ejecutarAtajo('solicitar', deps)
    const asignar = await ejecutarAtajo('asignar', deps)
    expect(asignar.ok).toBe(false)
    expect(asignar.mensaje).toBe('Solo se asigna una solicitud confirmada.')

    expect(await ejecutarAtajo('cierre', deps)).toEqual({
      ok: false,
      mensaje: 'El servicio no está en curso.',
    })
    expect(visitaDeHoy(await repo.listarSolicitudes())?.estado).toBe('asignada')
  })

  it('con datos de otro día la llegada avisa que hay que empezar de nuevo', async () => {
    const { deps } = preparar(ahora)
    const manana = new Date(ahora.getTime() + 24 * 3_600_000)
    // Datos creados hoy, pero el reloj ya va un día adelante.
    const otroDia = new MockRepository({
      almacen: almacenEnMemoria(),
      semilla: () => crearSemilla(ahora),
      reloj: () => manana,
    })
    const r = await ejecutarAtajo('llegada', { ...deps, repo: otroDia })
    expect(r.ok).toBe(false)
    expect(r.mensaje).toMatch(/Empieza de nuevo/)
  })
})
