import { eq } from 'drizzle-orm'
import { waContactos } from '../db/esquema'
import type { Dependencias } from '../servicios/base'
import { telefonoDeWaId } from '../sofia/servicio'
import { enviadorNulo, type EnviadorAvisos } from '../trabajador/cola'
import { ventanaAbierta, type ClienteMeta } from './cliente-meta'
import { NOMBRE_PLANTILLA, variableDePlantilla } from './plantillas'

/** El `wa_id` de un teléfono de Guatemala. */
export const waIdDeTelefono = (telefono: string) => (telefono.length === 8 ? `502${telefono}` : telefono)

/**
 * Entrega de los avisos de la cola por WhatsApp. Si la persona nos escribió hace menos de 24 horas
 * se manda texto libre; si no, la plantilla aprobada del tipo de aviso.
 */
export function enviadorMeta(deps: Dependencias, meta: ClienteMeta): EnviadorAvisos {
  return {
    async enviar(m) {
      const waId = waIdDeTelefono(m.telefono)
      const [c] = await deps.conexion.db.select({ u: waContactos.ultimoEntranteEn }).from(waContactos).where(eq(waContactos.waId, waId))
      const tipo = m.tipo as keyof typeof NOMBRE_PLANTILLA
      if (ventanaAbierta(c?.u ?? null, deps.reloj())) {
        const r = await meta.enviarTexto(waId, m.enlace ? `${m.texto} ${m.enlace}` : m.texto)
        return { ok: true, referencia: r.wamid }
      }
      const nombre = NOMBRE_PLANTILLA[tipo]
      if (!nombre) return { ok: false, error: `No hay plantilla para ${m.tipo}.` }
      const r = await meta.enviarPlantilla(waId, nombre, [variableDePlantilla(m.texto, m.enlace)])
      return { ok: true, referencia: r.wamid }
    },
  }
}

/** El enviador de la cola: por WhatsApp si está activo, y si no, ninguno (los avisos quedan en la bandeja). */
export function enviadorDeAvisos(deps: Dependencias): EnviadorAvisos {
  return deps.whatsapp ? enviadorMeta(deps, deps.whatsapp) : enviadorNulo
}

export { telefonoDeWaId }
