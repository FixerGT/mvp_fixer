import { z } from 'zod'
import { FIXO_CONFIG } from '../config/fixo.config'
import { pinMovido } from '../mapa/coordenadas'
import type { Resultado } from '../solicitud/maquina'
import type { Actor, EventoBitacora } from '../solicitud/tipos'
import type { Hogar } from './tipos'

/** Cómo confirmó el equipo que la casa existe y es del cliente. */
export const METODOS_VERIFICACION_HOGAR = ['llamada', 'foto_whatsapp', 'servicio_anterior'] as const
export type MetodoVerificacionHogar = (typeof METODOS_VERIFICACION_HOGAR)[number]

export const ETIQUETA_VERIFICACION_HOGAR: Record<MetodoVerificacionHogar, string> = {
  llamada: 'Por llamada',
  foto_whatsapp: 'Foto por WhatsApp',
  servicio_anterior: 'Servicio anterior',
}

/** Se guarda en el `Hogar`. Se verifica una sola vez; se pierde si cambia el lugar. */
export interface VerificacionHogar {
  metodo: MetodoVerificacionHogar
  nota: string
  por: Actor
  en: string
}

export const verificarHogarSchema = z.object({
  metodo: z.enum(METODOS_VERIFICACION_HOGAR, { error: 'Elige cómo la verificaste' }),
  nota: z.string().trim().max(300).default(''),
})
export type VerificarHogarInput = z.input<typeof verificarHogarSchema>
export type VerificarHogar = z.output<typeof verificarHogarSchema>

export function hogarVerificado(h: Pick<Hogar, 'verificacion'> | null | undefined): boolean {
  return h?.verificacion != null
}

/**
 * El lugar de la casa: si cambia algo de esto, hay que volver a verificarla.
 * Municipio, zona, dirección y el pin del mapa: moverlo más de `umbralPinM` cuenta como otro lugar
 * (poner o quitar el pin no).
 */
export function mismoLugar(
  a: Pick<Hogar, 'ubicacion' | 'privado'>,
  b: Pick<Hogar, 'ubicacion' | 'privado'>,
  umbralPinM: number = FIXO_CONFIG.mapa.umbralCambioPinM,
): boolean {
  const dir = (h: Pick<Hogar, 'privado'>) => h.privado.direccion.trim().replace(/\s+/g, ' ').toLowerCase()
  return (
    a.ubicacion.municipioId === b.ubicacion.municipioId &&
    (a.ubicacion.zona ?? null) === (b.ubicacion.zona ?? null) &&
    dir(a) === dir(b) &&
    !pinMovido(a.privado.coordenadas, b.privado.coordenadas, umbralPinM)
  )
}

/** Verificación que queda al guardar cambios de la casa: se conserva solo si el lugar no cambió. */
export function verificacionTrasEditar(
  previo: Pick<Hogar, 'ubicacion' | 'privado' | 'verificacion'> | null,
  nuevo: Pick<Hogar, 'ubicacion' | 'privado'>,
  umbralPinM?: number,
): VerificacionHogar | null {
  if (!previo?.verificacion) return null
  return mismoLugar(previo, nuevo, umbralPinM) ? previo.verificacion : null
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

type Fallo = Extract<Resultado<never>, { ok: false }>
const fallo = (codigo: 'SIN_PERMISO' | 'ESTADO_INVALIDO', mensaje: string): Fallo => ({
  ok: false,
  error: { codigo, mensaje },
})

/** Solo el equipo verifica casas; una sola vez y nunca una casa archivada. */
export function verificarHogar(
  h: Hogar,
  datos: VerificarHogar,
  ctx: { actor: Actor; ahora: string },
): Resultado<{ hogar: Hogar; evento: Omit<EventoBitacora, 'id'> }> {
  if (ctx.actor.tipo !== 'agente' && ctx.actor.tipo !== 'admin') {
    return fallo('SIN_PERMISO', 'Solo el equipo de Fixer verifica casas.')
  }
  if (h.archivada) return fallo('ESTADO_INVALIDO', 'Esta casa está archivada.')
  if (h.verificacion) return fallo('ESTADO_INVALIDO', 'Esta casa ya está verificada.')
  const verificacion: VerificacionHogar = {
    metodo: datos.metodo,
    nota: datos.nota,
    por: ctx.actor,
    en: ctx.ahora,
  }
  return {
    ok: true,
    valor: {
      hogar: { ...h, verificacion },
      evento: {
        en: ctx.ahora,
        actor: ctx.actor,
        accion: 'verificar_hogar',
        entidad: 'hogar',
        entidadId: h.id,
        antes: { verificacion: null },
        despues: { verificacion: { metodo: verificacion.metodo, nota: verificacion.nota } },
      },
    },
  }
}
