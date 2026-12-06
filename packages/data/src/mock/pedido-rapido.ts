import {
  cambiarRecurrencia,
  crearRecurrencia,
  crearSolicitud,
  hoyEnGuatemala,
  marcarFavorita,
  nuevaRecurrenciaSchema,
  snapshotDeHogar,
  solicitudDeVisita,
  validarItems,
  validarPreferencia,
  visitasPorCrear,
  type Actor,
  type CambioRecurrencia,
  type EventoNuevo,
  type Favorita,
  type FixoConfig,
  type NuevaRecurrenciaInput,
  type PreferenciaHogar,
  type PreferenciaHogarInput,
  type Recurrencia,
} from '@fixer/domain'
import type { ResultadoRepo } from '../repositorio'
import type { EstadoDemo } from './mock-repository'

/**
 * Piezas del mock para pedir en 1 toque: limpieza de siempre por casa, favoritas y limpiezas
 * fijas. Funciones puras sobre el estado; las reglas vienen de `@fixer/domain`.
 * La bitácora no tiene entidad propia para esto: queda en la del cliente o la de la casa.
 */

export interface PasoRapido<T> {
  estado: EstadoDemo | null
  eventos: EventoNuevo[]
  resultado: ResultadoRepo<T>
}

const sinCambios = <T>(resultado: ResultadoRepo<T>): PasoRapido<T> => ({ estado: null, eventos: [], resultado })
const sinPermiso = <T>(mensaje = 'Solo el cliente puede cambiar esto.'): PasoRapido<T> =>
  sinCambios({ ok: false, error: { codigo: 'SIN_PERMISO', mensaje } })
const invalidos = <T>(mensaje: string): PasoRapido<T> =>
  sinCambios({ ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje, campos: {} } })

function evento(actor: Actor, ahora: string, accion: string, entidad: 'cliente' | 'hogar', entidadId: string, despues: Record<string, unknown>): EventoNuevo {
  return { en: ahora, actor, accion, entidad, entidadId, antes: null, despues }
}

// ---------- limpieza de siempre ----------

export function preferenciasEn(e: EstadoDemo, clienteId: string): PreferenciaHogar[] {
  return (e.preferenciasHogar ?? []).filter((p) => p.clienteId === clienteId)
}

export function guardarPreferenciaEn(
  e: EstadoDemo,
  hogarId: string,
  input: PreferenciaHogarInput,
  actor: Actor,
  ahora: string,
): PasoRapido<PreferenciaHogar> {
  const hogar = (e.hogares ?? []).find((h) => h.id === hogarId && !h.archivada)
  if (!hogar) return sinCambios({ ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la casa.' } })
  if (actor.tipo !== 'cliente' || actor.id !== hogar.clienteId) return sinPermiso()
  const v = validarPreferencia(input, e.servicios)
  if (!v.ok) return invalidos(v.mensaje)
  const pref: PreferenciaHogar = { hogarId, clienteId: hogar.clienteId, ...v.data, actualizadaEn: ahora }
  const resto = (e.preferenciasHogar ?? []).filter((p) => p.hogarId !== hogarId)
  return {
    estado: { ...e, preferenciasHogar: [...resto, pref] },
    eventos: [
      evento(actor, ahora, 'limpieza_de_siempre', 'hogar', hogarId, {
        items: pref.items.map((i) => i.servicioId),
        turno: pref.turno,
      }),
    ],
    resultado: { ok: true, valor: pref },
  }
}

// ---------- favoritas ----------

export function favoritasEn(e: EstadoDemo, clienteId: string): Favorita[] {
  return e.favoritas?.[clienteId] ?? []
}

export function marcarFavoritaEn(
  e: EstadoDemo,
  proveedorId: string,
  actor: Actor,
  ahora: string,
  config: FixoConfig,
): PasoRapido<Favorita[]> {
  if (actor.tipo !== 'cliente') return sinPermiso()
  const actuales = favoritasEn(e, actor.id)
  const r = marcarFavorita(actor.id, proveedorId, { solicitudes: e.solicitudes, actuales, ahora, config })
  if (!r.ok) return sinCambios({ ok: false, error: r.error })
  if (actuales.some((f) => f.proveedorId === proveedorId)) return sinCambios({ ok: true, valor: actuales })
  const nuevas = [...actuales, r.valor]
  return {
    estado: { ...e, favoritas: { ...e.favoritas, [actor.id]: nuevas } },
    eventos: [evento(actor, ahora, 'favorita_marcada', 'cliente', actor.id, { proveedorId })],
    resultado: { ok: true, valor: nuevas },
  }
}

export function quitarFavoritaEn(e: EstadoDemo, proveedorId: string, actor: Actor, ahora: string): PasoRapido<Favorita[]> {
  if (actor.tipo !== 'cliente') return sinPermiso()
  const actuales = favoritasEn(e, actor.id)
  if (!actuales.some((f) => f.proveedorId === proveedorId)) return sinCambios({ ok: true, valor: actuales })
  const nuevas = actuales.filter((f) => f.proveedorId !== proveedorId)
  return {
    estado: { ...e, favoritas: { ...e.favoritas, [actor.id]: nuevas } },
    eventos: [evento(actor, ahora, 'favorita_quitada', 'cliente', actor.id, { proveedorId })],
    resultado: { ok: true, valor: nuevas },
  }
}

// ---------- limpiezas fijas ----------

export function recurrenciasEn(e: EstadoDemo, clienteId: string): Recurrencia[] {
  return (e.recurrencias ?? []).filter((r) => r.clienteId === clienteId)
}

export function crearRecurrenciaEn(
  e: EstadoDemo,
  input: NuevaRecurrenciaInput,
  actor: Actor,
  deps: { ahora: string; id: string; config: FixoConfig },
): PasoRapido<Recurrencia> {
  if (actor.tipo !== 'cliente') return sinPermiso()
  const p = nuevaRecurrenciaSchema.safeParse(input)
  if (!p.success) return invalidos('Revisa los datos de la limpieza fija.')
  const hogar = (e.hogares ?? []).find((h) => h.id === p.data.hogarId && h.clienteId === actor.id && !h.archivada)
  if (!hogar) return sinCambios({ ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la casa.' } })
  const items = validarItems(p.data.items, e.servicios)
  if (!items.ok) return invalidos(items.mensaje)
  if (p.data.primeraSolicitudId) {
    const primera = e.solicitudes.find((s) => s.id === p.data.primeraSolicitudId)
    if (!primera || primera.clienteId !== actor.id) return invalidos('No encontramos la primera visita.')
    if (primera.recurrenciaId) return invalidos('Esta visita ya es parte de una limpieza fija.')
    if (primera.fecha !== p.data.primeraFecha) return invalidos('La fecha tiene que ser la de esa visita.')
  }
  const r = crearRecurrencia(p.data, { id: deps.id, ahora: deps.ahora, clienteId: actor.id, config: deps.config })
  if (!r.ok) return invalidos(r.error.mensaje)
  const rec = r.valor
  return {
    estado: {
      ...e,
      recurrencias: [...(e.recurrencias ?? []), rec],
      // La primera visita queda marcada como parte de la serie.
      solicitudes: e.solicitudes.map((s) => (s.id === p.data.primeraSolicitudId ? { ...s, recurrenciaId: rec.id } : s)),
    },
    eventos: [
      evento(actor, deps.ahora, 'limpieza_fija_creada', 'cliente', actor.id, {
        recurrenciaId: rec.id,
        frecuencia: rec.frecuencia,
        proximaFecha: rec.proximaFecha,
      }),
    ],
    resultado: { ok: true, valor: rec },
  }
}

export function cambiarRecurrenciaEn(
  e: EstadoDemo,
  id: string,
  cambio: CambioRecurrencia,
  actor: Actor,
  ahora: string,
): PasoRapido<Recurrencia> {
  const r = (e.recurrencias ?? []).find((x) => x.id === id)
  if (!r) return sinCambios({ ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la limpieza fija.' } })
  if (actor.tipo !== 'cliente' || actor.id !== r.clienteId) return sinPermiso()
  const n = cambiarRecurrencia(r, cambio, { ahora, hoy: hoyEnGuatemala(new Date(ahora)) })
  if (!n.ok) return sinCambios({ ok: false, error: { codigo: 'ESTADO_INVALIDO', mensaje: n.error.mensaje } })
  return {
    estado: { ...e, recurrencias: (e.recurrencias ?? []).map((x) => (x.id === id ? n.valor : x)) },
    eventos: [
      evento(actor, ahora, `limpieza_fija_${cambio}`, 'cliente', actor.id, {
        recurrenciaId: id,
        estado: n.valor.estado,
      }),
    ],
    resultado: { ok: true, valor: n.valor },
  }
}

/**
 * Crea, al leer, la solicitud de cada visita a la que ya le toca (unos días antes). Cada una
 * sigue el flujo de siempre. Si la casa ya no está, la serie se pausa: si no, cada lectura
 * la vería pendiente y no avanzaría.
 */
export function recurrenciasAlDia(
  e: EstadoDemo,
  ahora: string,
  config: FixoConfig,
  deps: { id: () => string; token: () => string; codigo?: () => string },
): PasoRapido<null> | null {
  const hoy = hoyEnGuatemala(new Date(ahora))
  let estado = e
  const eventos: EventoNuevo[] = []
  for (const r of e.recurrencias ?? []) {
    const { fechas, proximaFecha } = visitasPorCrear(r, hoy, config)
    if (proximaFecha === r.proximaFecha) continue
    const hogar = (estado.hogares ?? []).find((h) => h.id === r.hogarId && !h.archivada)
    if (!hogar) {
      const sistema: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Limpieza fija' }
      estado = {
        ...estado,
        recurrencias: (estado.recurrencias ?? []).map((x) =>
          x.id === r.id ? { ...x, estado: 'pausada', actualizadaEn: ahora } : x,
        ),
      }
      eventos.push(
        evento(sistema, ahora, 'limpieza_fija_pausar', 'cliente', r.clienteId, {
          recurrenciaId: r.id,
          estado: 'pausada',
          motivo: 'casa_archivada',
        }),
      )
      continue
    }
    const nuevas: string[] = []
    let contador = estado.contador
    let solicitudes = estado.solicitudes
    for (const fecha of fechas) {
      contador++
      const actor: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Limpieza fija' }
      const { solicitud, evento: ev } = crearSolicitud(
        { ...solicitudDeVisita(r, fecha), idempotencyKey: `${r.id}-${fecha}`, aceptaPrivacidad: true },
        { id: deps.id(), codigo: deps.codigo?.() ?? `FX-${String(contador).padStart(4, '0')}`, token: deps.token() },
        { actor, ahora, clienteId: r.clienteId, hogarSnapshot: snapshotDeHogar(hogar), config, recurrenciaId: r.id },
      )
      solicitudes = [...solicitudes, solicitud]
      nuevas.push(solicitud.id)
      eventos.push(ev)
    }
    estado = {
      ...estado,
      contador,
      solicitudes,
      recurrencias: (estado.recurrencias ?? []).map((x) =>
        x.id === r.id
          ? { ...x, proximaFecha, solicitudes: [...x.solicitudes, ...nuevas], actualizadaEn: ahora }
          : x,
      ),
    }
  }
  if (estado === e) return null
  return { estado, eventos, resultado: { ok: true, valor: null } }
}
