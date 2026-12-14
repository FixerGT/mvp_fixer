import type { FixerRepository, ResultadoRepo } from '@fixer/data'
import {
  FIXO_CONFIG,
  comprobanteActual,
  sumarDias,
  cotizacionVigente,
  finTurnoIso,
  formatoQ,
  hoyEnGuatemala,
  puede,
  type AccionInput,
  type Actor,
  type SesionAcceso,
  type Solicitud,
  type TipoAccion,
  type TurnoId,
} from '@fixer/domain'
import { sesionDesdeAcceso, type SesionFixer } from '@/features/acceso/hooks/use-sesion'
import { ofertasDelRecorrido, servicioDelRecorrido } from './contexto'
import {
  CASA_GABRIELA,
  CUENTA_SEMILLA,
  PERSONAS,
  PERSONAS_DEMO,
  type PersonaDemo,
  type PersonaId,
} from './personas'

/**
 * Atajos del recorrido. Hacen lo mismo que haría cada persona en su pantalla, por el
 * mismo repositorio y con las mismas reglas: entrar pide un código y lo verifica
 * (solo en modo de prueba el código llega en la respuesta), y cada paso pregunta antes
 * al dominio (`puede`). Si el estado no lo permite, devuelven el motivo y no cambian nada.
 */

/** Sesiones del recorrido, una por persona, para no pedir un código en cada cambio. */
export interface SesionesDemo {
  leer(persona: PersonaId): SesionFixer | null
  guardar(persona: PersonaId, sesion: SesionFixer): void
}

export interface DepsAtajo {
  repo: FixerRepository
  sesiones: SesionesDemo
  /** Sin modo de prueba no hay atajos: el código no llega en la respuesta. */
  modoPrueba: boolean
  /** Hora actual; se inyecta en pruebas. */
  ahora?: () => Date
}

export type ResultadoAtajo = { ok: true; mensaje: string } | { ok: false; mensaje: string }
export type ResultadoSesion =
  { ok: true; sesion: SesionFixer; creada: boolean } | { ok: false; mensaje: string }

const listo = (mensaje: string): ResultadoAtajo => ({ ok: true, mensaje })
const fallo = (mensaje: string) => ({ ok: false as const, mensaje })

export const MENSAJES_ATAJO = {
  sinModoPrueba: 'Los atajos solo funcionan en modo de prueba.',
  sinCodigo: 'El código no llegó en pantalla. Revisa que el modo de prueba esté encendido.',
  sinAlta: 'Esta cuenta no existe en los datos de prueba.',
  sinServicio: 'Primero Gabriela tiene que pedir su limpieza (escena 2).',
  yaHecho: 'Este paso ya estaba hecho.',
  tarde: 'Hoy ya terminó el último turno: Rosa no podrá marcar su llegada hasta mañana.',
} as const

/** Atajos disponibles: ninguno sin modo de prueba. */
export function atajosDisponibles(modoPrueba: boolean): readonly PersonaId[] {
  return modoPrueba ? PERSONAS : []
}

function ahoraDe(deps: DepsAtajo): Date {
  return deps.ahora?.() ?? new Date()
}

/** ¿La sesión guardada sigue sirviendo? (no venció y la cuenta existe y está activa). */
async function sigueVigente(p: PersonaDemo, s: SesionFixer, deps: DepsAtajo): Promise<boolean> {
  if (s.tipo !== p.tipo || Date.parse(s.expiraEn) <= ahoraDe(deps).getTime()) return false
  const { repo } = deps
  if (p.tipo === 'cliente') return (await repo.obtenerCliente(s.id))?.telefono === p.telefono
  if (p.tipo === 'equipo')
    return (await repo.listarUsuarios()).some((u) => u.id === s.id && u.activo)
  return (await repo.listarProveedores()).some((x) => x.id === s.id && x.activo)
}

/**
 * Sesión de una persona del recorrido. Reusa la guardada si sigue vigente; si no, pide un
 * código, lo verifica y, si es Gabriela y no tiene cuenta, la crea con su casa de ejemplo.
 */
export async function sesionDe(persona: PersonaId, deps: DepsAtajo): Promise<ResultadoSesion> {
  if (!deps.modoPrueba) return fallo(MENSAJES_ATAJO.sinModoPrueba)
  const p = PERSONAS_DEMO[persona]
  const guardada = deps.sesiones.leer(persona)
  if (guardada && (await sigueVigente(p, guardada, deps))) {
    return { ok: true, sesion: guardada, creada: false }
  }

  const { repo } = deps
  const pedido = await repo.solicitarCodigo({ tipo: p.tipo, telefono: p.telefono })
  if (!pedido.ok) return fallo(pedido.error.mensaje)
  const codigo = pedido.valor.codigoDemo
  if (!codigo) return fallo(MENSAJES_ATAJO.sinCodigo)
  const v = await repo.verificarCodigo({ tipo: p.tipo, telefono: p.telefono, codigo })
  if (!v.ok) return fallo(v.error.mensaje)

  let acceso: SesionAcceso
  let creada = false
  if (v.valor.resultado === 'sesion') {
    acceso = v.valor.sesion
  } else {
    if (p.tipo !== 'cliente') return fallo(MENSAJES_ATAJO.sinAlta)
    const alta = await repo.crearCuentaCliente({
      permisoAlta: v.valor.permisoAlta,
      nombre: p.nombre,
      primerHogar: CASA_GABRIELA,
    })
    if (!alta.ok) return fallo(alta.error.mensaje)
    acceso = alta.valor.sesion
    creada = true
  }
  const sesion = sesionDesdeAcceso(acceso)
  deps.sesiones.guardar(persona, sesion)
  return { ok: true, sesion, creada }
}

/** Turno de hoy que todavía no termina (si ya terminaron los dos, el de la tarde). */
/** Mañana, o el lunes si mañana es domingo (el domingo pide 48 horas de aviso). */
export function fechaDeServicioDemo(ahora: Date): string {
  const manana = sumarDias(hoyEnGuatemala(ahora), 1)
  return new Date(`${manana}T12:00:00Z`).getUTCDay() === 0 ? sumarDias(manana, 1) : manana
}

export function turnoParaHoy(ahora: Date): TurnoId {
  const hoy = hoyEnGuatemala(ahora)
  return ahora.toISOString() <= finTurnoIso(hoy, 'manana') ? 'manana' : 'tarde'
}

// ---------- «Hacerlo por mí» en cada escena ----------

export const ATAJOS = [
  'crear_cuenta',
  'solicitar',
  'cotizar',
  'pagar',
  'verificar',
  'asignar',
  'en_camino',
  'publicar_ofertas',
  'ofertar',
  'elegir_oferta',
] as const
export type AtajoId = (typeof ATAJOS)[number]

const MONTO_DEMO = 350_00
const COMPROBANTE_DEMO = {
  nombre: 'transferencia-de-prueba.jpg',
  tipoMime: 'image/jpeg' as const,
  tamanoBytes: 160_000,
}
/** Un punto a unos 2 km de la casa de Gabriela, para ver «llega en ~N min». */
const POSICION_DEMO = { lat: 14.6045, lng: -90.5005, precisionM: 25 }

const LUCIA: Actor = { tipo: 'agente', id: 'u-lucia', nombre: PERSONAS_DEMO.lucia.nombre }
const ROSA: Actor = {
  tipo: 'proveedor',
  id: CUENTA_SEMILLA.rosa!,
  nombre: PERSONAS_DEMO.rosa.nombre,
}

interface Movimiento {
  tipo: TipoAccion
  actor: (gabriela: Actor) => Actor
  /** ¿Todavía falta? Es una condición del guion, no una regla del negocio. */
  falta: (s: Solicitud) => boolean
  datos: (s: Solicitud) => AccionInput
}

const deGabriela = (g: Actor) => g
const deLucia = () => LUCIA

const MOVIMIENTOS: Record<'cotizar' | 'pagar' | 'asignar', Movimiento[]> = {
  cotizar: [
    {
      tipo: 'cotizar',
      actor: deLucia,
      falta: (s) => s.cotizaciones.length === 0,
      datos: () => ({
        tipo: 'cotizar',
        montoCentavos: MONTO_DEMO,
        detalle: 'Limpieza de casa de 3 habitaciones',
      }),
    },
  ],
  pagar: [
    {
      tipo: 'aceptar_cotizacion',
      actor: deGabriela,
      falta: (s) => !cotizacionVigente(s)?.aceptadaEn,
      datos: (s) => ({ tipo: 'aceptar_cotizacion', version: cotizacionVigente(s)?.version ?? 1 }),
    },
    {
      tipo: 'subir_comprobante',
      actor: deGabriela,
      falta: (s) => !comprobanteActual(s),
      datos: () => ({ tipo: 'subir_comprobante', archivo: COMPROBANTE_DEMO }),
    },
  ],
  asignar: [
    {
      tipo: 'asignar',
      actor: deLucia,
      falta: (s) => !s.proveedorId,
      datos: () => ({ tipo: 'asignar', proveedorId: ROSA.id }),
    },
  ],
}

const EXITO: Record<keyof typeof MOVIMIENTOS, string> = {
  cotizar: `Listo: Lucía cotizó ${formatoQ(MONTO_DEMO)}.`,
  pagar: 'Listo: Gabriela aceptó el precio y subió su comprobante.',
  asignar: 'Listo: Rosa quedó asignada.',
}

/** Hace los movimientos en orden. Lo hecho se salta; antes de cada uno se pregunta al dominio. */
async function mover(
  repo: FixerRepository,
  id: string,
  gabriela: Actor,
  movimientos: Movimiento[],
  exito: string,
): Promise<ResultadoAtajo> {
  let hechos = 0
  let motivo: string | null = null
  for (const m of movimientos) {
    const s = await repo.obtenerSolicitud(id)
    if (!s) return fallo(MENSAJES_ATAJO.sinServicio)
    if (!m.falta(s)) continue
    const actor = m.actor(gabriela)
    const permiso = puede(s, m.tipo, actor.tipo, FIXO_CONFIG)
    if (!permiso.ok) {
      motivo ??= permiso.error.mensaje
      continue
    }
    const r: ResultadoRepo<Solicitud> = await repo.ejecutar(id, m.datos(s), actor)
    if (!r.ok) return fallo(r.error.mensaje)
    hechos++
  }
  if (hechos > 0) return listo(exito)
  return motivo ? fallo(motivo) : listo(MENSAJES_ATAJO.yaHecho)
}

async function actorGabriela(deps: DepsAtajo): Promise<Actor | ResultadoAtajo> {
  const r = await sesionDe('gabriela', deps)
  if (!r.ok) return r
  return { tipo: 'cliente', id: r.sesion.id, nombre: PERSONAS_DEMO.gabriela.nombre }
}

const esActor = (x: Actor | ResultadoAtajo): x is Actor => 'tipo' in x

/** Quienes ofertan en el recorrido: Rosa y Carmen trabajan en la zona de Gabriela. */
const CARMEN: Actor = { tipo: 'proveedor', id: 'p-carmen', nombre: 'Carmen' }
const OFERTAS_DEMO: ReadonlyArray<{ actor: Actor; montoCentavos: number; comentario: string }> = [
  { actor: ROSA, montoCentavos: 340_00, comentario: 'Llevo mis productos.' },
  { actor: CARMEN, montoCentavos: 320_00, comentario: 'Puedo llegar temprano.' },
]

/** «Con ofertas»: publicar, ofertar y elegir. Van aparte del servicio del recorrido. */
async function atajoOfertas(
  atajo: 'publicar_ofertas' | 'ofertar' | 'elegir_oferta',
  gabriela: Actor,
  deps: DepsAtajo,
): Promise<ResultadoAtajo> {
  const { repo } = deps
  const publicada = await ofertasDelRecorrido(repo)
  if (atajo === 'publicar_ofertas') {
    if (publicada) return listo('Gabriela ya publicó su limpieza «Con ofertas».')
    const casa = (await repo.listarHogares(gabriela.id)).find((h) => !h.archivada)
    if (!casa) return fallo('Gabriela no tiene una casa guardada.')
    const r = await repo.crearSolicitud(
      {
        idempotencyKey: crypto.randomUUID(),
        hogarId: casa.id,
        items: [{ servicioId: 'express', cantidad: 1 }],
        fecha: sumarDias(hoyEnGuatemala(ahoraDe(deps)), 2),
        turno: 'manana',
        metodoPago: 'tarjeta',
        aceptaPrivacidad: true,
        modo: 'ofertas',
        precioSugeridoCentavos: MONTO_DEMO,
      },
      gabriela,
    )
    return r.ok ? listo(`Listo: Gabriela publicó ${r.valor.codigo} «Con ofertas».`) : fallo(r.error.mensaje)
  }
  if (!publicada) return fallo('Primero Gabriela tiene que publicar su limpieza «Con ofertas».')
  if (atajo === 'ofertar') {
    // Ya se eligió una: ofertar otra vez no tiene sentido.
    if (publicada.publicacion?.resultado != null) return listo(MENSAJES_ATAJO.yaHecho)
    let hechas = 0
    for (const o of OFERTAS_DEMO) {
      const yaOferto = publicada.publicacion?.ofertas.some(
        (x) => x.proveedorId === o.actor.id && x.estado === 'vigente',
      )
      if (yaOferto) continue
      const r = await repo.ofertar(publicada.id, o, o.actor)
      if (!r.ok) return fallo(r.error.mensaje)
      hechas++
    }
    return listo(hechas ? 'Listo: Rosa y Carmen mandaron su oferta.' : MENSAJES_ATAJO.yaHecho)
  }
  const ofertas = await repo.listarOfertas(publicada.id, gabriela)
  if (!ofertas.ok) return fallo(ofertas.error.mensaje)
  if (ofertas.valor.some((o) => o.estado === 'elegida')) return listo(MENSAJES_ATAJO.yaHecho)
  const mejor = ofertas.valor.find((o) => o.estado === 'vigente')
  if (!mejor) return fallo('Todavía no hay ofertas para elegir.')
  const r = await repo.ejecutar(publicada.id, { tipo: 'elegir_oferta', ofertaId: mejor.id }, gabriela)
  return r.ok
    ? listo(`Listo: Gabriela eligió a ${mejor.perfil.nombrePila} por ${formatoQ(mejor.montoCentavos)}.`)
    : fallo(r.error.mensaje)
}

export async function ejecutarAtajo(atajo: AtajoId, deps: DepsAtajo): Promise<ResultadoAtajo> {
  if (!deps.modoPrueba) return fallo(MENSAJES_ATAJO.sinModoPrueba)
  const { repo } = deps

  if (atajo === 'crear_cuenta') {
    const r = await sesionDe('gabriela', deps)
    if (!r.ok) return r
    return listo(
      r.creada
        ? 'Listo: Gabriela creó su cuenta con su casa y su pin en el mapa.'
        : 'Gabriela ya tenía su cuenta.',
    )
  }

  const gabriela = await actorGabriela(deps)
  if (!esActor(gabriela)) return gabriela
  if (atajo === 'publicar_ofertas' || atajo === 'ofertar' || atajo === 'elegir_oferta') {
    return atajoOfertas(atajo, gabriela, deps)
  }
  const servicio = await servicioDelRecorrido(repo)

  if (atajo === 'solicitar') {
    if (servicio) return listo('Gabriela ya pidió su limpieza.')
    const casa = (await repo.listarHogares(gabriela.id)).find((h) => !h.archivada)
    if (!casa) return fallo('Gabriela no tiene una casa guardada.')
    const ahora = ahoraDe(deps)
    const turno = turnoParaHoy(ahora)
    const r = await repo.crearSolicitud(
      {
        idempotencyKey: crypto.randomUUID(),
        hogarId: casa.id,
        items: [{ servicioId: 'express', cantidad: 1 }],
        // No hay servicio el mismo día: la fecha es mañana (o el lunes, si mañana es domingo).
        fecha: fechaDeServicioDemo(ahora),
        turno,
        metodoPago: 'tarjeta',
        aceptaPrivacidad: true,
      },
      gabriela,
    )
    if (!r.ok) return fallo(r.error.mensaje)
    const tarde = ahora.toISOString() > finTurnoIso(r.valor.fecha, turno)
    return listo(
      `Listo: Gabriela pidió ${r.valor.codigo} para mañana.${tarde ? ` ${MENSAJES_ATAJO.tarde}` : ''}`,
    )
  }

  if (!servicio) return fallo(MENSAJES_ATAJO.sinServicio)

  switch (atajo) {
    case 'cotizar':
    case 'pagar':
    case 'asignar':
      return mover(repo, servicio.id, gabriela, MOVIMIENTOS[atajo], EXITO[atajo])

    case 'verificar': {
      let hechos = 0
      if (comprobanteActual(servicio)?.estado === 'en_revision') {
        const r = await repo.ejecutar(servicio.id, { tipo: 'verificar_comprobante' }, LUCIA)
        if (!r.ok) return fallo(r.error.mensaje)
        hechos++
      } else if (comprobanteActual(servicio)?.estado !== 'verificado') {
        return fallo('Primero Gabriela tiene que subir su comprobante (escena 4).')
      }
      if (!(await repo.verificacionHogar(servicio.hogarId))) {
        const r = await repo.verificarHogar(
          servicio.hogarId,
          { metodo: 'llamada', nota: 'Confirmó la dirección y la garita por llamada.' },
          LUCIA,
        )
        if (!r.ok) return fallo(r.error.mensaje)
        hechos++
      }
      return listo(
        hechos ? 'Listo: el pago y la casa quedaron verificados.' : MENSAJES_ATAJO.yaHecho,
      )
    }

    case 'en_camino': {
      if (servicio.proveedorId !== ROSA.id)
        return fallo('Primero el equipo tiene que asignar a Rosa (escena 6).')
      if (!servicio.enCamino) {
        const r = await repo.ejecutar(servicio.id, { tipo: 'marcar_en_camino' }, ROSA)
        if (!r.ok) return fallo(r.error.mensaje)
      }
      const p = await repo.actualizarPosicion(servicio.id, POSICION_DEMO, ROSA)
      if (!p.ok) return fallo(p.error.mensaje)
      return listo('Listo: Rosa va en camino. Su ubicación es de ejemplo, a unos 2 km.')
    }
  }
}
