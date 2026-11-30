import {
  nuevaPosicion,
  posicionEnCaminoSchema,
  puedeCompartirPosicion,
  vaEnCamino,
  vistaEnCamino,
  type Actor,
  type EnCaminoVisible,
  type FixoConfig,
  type Lector,
  type PosicionEnCamino,
  type PosicionEnCaminoInput,
} from '@fixer/domain'
import type { ResultadoRepo } from '../repositorio'
import type { EstadoDemo } from './mock-repository'

/**
 * Piezas del mock para "Voy en camino". Funciones puras sobre el estado: la clase solo las
 * conecta y guarda. Nada de esto escribe en la bitácora: solo se guarda la última ubicación
 * por solicitud, y se borra en cuanto deja de ir en camino (llegó, se reasignó o se canceló).
 */

/** Guarda la última ubicación de quien va en camino (reemplaza la anterior). */
export function actualizarPosicionEn(
  e: EstadoDemo,
  solicitudId: string,
  input: PosicionEnCaminoInput,
  actor: Actor,
  ahora: string,
): { estado: EstadoDemo | null; resultado: ResultadoRepo<PosicionEnCamino> } {
  const p = posicionEnCaminoSchema.safeParse(input)
  if (!p.success) {
    return {
      estado: null,
      resultado: {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Ubicación inválida.', campos: {} },
      },
    }
  }
  const s = e.solicitudes.find((x) => x.id === solicitudId)
  if (!s) {
    return {
      estado: null,
      resultado: { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos el servicio.' } },
    }
  }
  const permiso = puedeCompartirPosicion(s, actor, ahora)
  if (!permiso.ok) return { estado: null, resultado: permiso }
  const posicion = nuevaPosicion(p.data, ahora)
  return {
    estado: { ...e, posicionesEnCamino: { ...(e.posicionesEnCamino ?? {}), [solicitudId]: posicion } },
    resultado: { ok: true, valor: posicion },
  }
}

/** Lo que ve `lector` del "en camino" de una solicitud (null si no va en camino o no le toca). */
export function posicionEnCaminoEn(
  e: EstadoDemo,
  solicitudId: string,
  lector: Lector,
  ahora: string,
  config: FixoConfig,
): EnCaminoVisible | null {
  const s = e.solicitudes.find((x) => x.id === solicitudId)
  if (!s) return null
  const casa = (e.hogares ?? []).find((h) => h.id === s.hogarId)?.privado.coordenadas ?? null
  const posicion = e.posicionesEnCamino?.[solicitudId] ?? null
  return vistaEnCamino(s, posicion, lector, ahora, config.enCamino, casa)
}

/**
 * La bitácora de la casa no guarda el pin: solo si está fijado. Así un cambio de pin queda
 * registrado sin dejar las coordenadas para siempre en un registro que no se borra.
 */
export function sinPinParaBitacora(r: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!r || typeof r.privado !== 'object' || r.privado === null) return r
  const { coordenadas, ...privado } = r.privado as Record<string, unknown>
  return { ...r, privado: { ...privado, pin: coordenadas ? 'fijado' : 'sin pin' } }
}

/** Borra las ubicaciones de quien ya no va en camino. Sin historial: no queda nada. */
export function sinPosicionesTerminadas(e: EstadoDemo): EstadoDemo {
  const actuales = e.posicionesEnCamino
  if (!actuales) return e
  const quedan = Object.fromEntries(
    Object.entries(actuales).filter(([id]) => {
      const s = e.solicitudes.find((x) => x.id === id)
      return s != null && vaEnCamino(s)
    }),
  )
  if (Object.keys(quedan).length === Object.keys(actuales).length) return e
  return { ...e, posicionesEnCamino: quedan }
}
