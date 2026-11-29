import {
  codigosLlegadaPara,
  hogarVerificado,
  verificacionTrasEditar,
  verificarHogar,
  verificarHogarSchema,
  type Actor,
  type CodigosLlegada,
  type EventoNuevo,
  type Hogar,
  type VerificacionHogar,
  type VerificarHogarInput,
} from '@fixer/domain'
import type { ResultadoRepo } from '../repositorio'
import type { EstadoDemo } from './mock-repository'

/**
 * Piezas del mock para la llegada con QR y la verificación de la casa.
 * Funciones puras sobre el estado: la clase solo las conecta y guarda.
 */

/** ¿La casa de esta solicitud está verificada? Lo usa la regla de `asignar`. */
export function hogarDeSolicitudVerificado(e: EstadoDemo, hogarId: string): boolean {
  return hogarVerificado((e.hogares ?? []).find((h) => h.id === hogarId))
}

/** Códigos de llegada para el cliente dueño (la regla vive en el dominio). */
export function codigosDeLlegadaEn(
  e: EstadoDemo,
  solicitudId: string,
  actor: Actor,
  ahora: string,
): CodigosLlegada | null {
  const s = e.solicitudes.find((x) => x.id === solicitudId)
  return s ? codigosLlegadaPara(s, actor, ahora) : null
}

export function verificacionHogarEn(e: EstadoDemo, hogarId: string): VerificacionHogar | null {
  return (e.hogares ?? []).find((h) => h.id === hogarId)?.verificacion ?? null
}

/** Verifica una casa. Devuelve el estado nuevo (o null si no cambia) y el resultado. */
export function verificarHogarEn(
  e: EstadoDemo,
  hogarId: string,
  input: VerificarHogarInput,
  actor: Actor,
  ahora: string,
): { estado: Omit<EstadoDemo, 'bitacora'> | null; evento: EventoNuevo | null; resultado: ResultadoRepo<VerificacionHogar> } {
  const p = verificarHogarSchema.safeParse(input)
  if (!p.success) {
    return {
      estado: null,
      evento: null,
      resultado: {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'Elige cómo verificaste la casa.',
          campos: { metodo: 'Elige cómo la verificaste' },
        },
      },
    }
  }
  const hogar = (e.hogares ?? []).find((h) => h.id === hogarId)
  if (!hogar) {
    return {
      estado: null,
      evento: null,
      resultado: { ok: false, error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos la casa.' } },
    }
  }
  const r = verificarHogar(hogar, p.data, { actor, ahora })
  if (!r.ok) return { estado: null, evento: null, resultado: r }
  return {
    estado: { ...e, hogares: (e.hogares ?? []).map((h) => (h.id === hogarId ? r.valor.hogar : h)) },
    evento: r.valor.evento,
    resultado: { ok: true, valor: r.valor.hogar.verificacion! },
  }
}

/**
 * Al guardar una casa, la verificación no viene del formulario (el esquema la descarta):
 * se conserva la anterior solo si el lugar no cambió.
 */
export function conVerificacionAlGuardar(previo: Hogar | null, nuevo: Hogar): Hogar {
  const { verificacion: _, ...sinVerificacion } = nuevo
  const v = verificacionTrasEditar(previo, nuevo)
  if (v) return { ...sinVerificacion, verificacion: v }
  // Sin campo si nunca lo tuvo: así guardar sin cambios no deja un evento vacío en la bitácora.
  return previo?.verificacion !== undefined ? { ...sinVerificacion, verificacion: null } : sinVerificacion
}
