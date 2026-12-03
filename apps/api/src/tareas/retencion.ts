import { archivoVencido, type Actor, type Solicitud } from '@fixer/domain'
import { eq, isNull, lt } from 'drizzle-orm'
import { archivos, avisos, codigosAcceso, permisosAlta, sesiones, solicitudes } from '../db/esquema'
import { registrarEvento, type Dependencias } from '../servicios/base'
import { chatsAlDia } from '../servicios/chat'
import { limpiarLimites } from '../servicios/limites'
import { alDia } from '../servicios/solicitudes'

/**
 * Tarea de retención: borra lo que ya no se debe guardar. Se programa una vez al día
 * (`pnpm --filter @fixer/api tarea:retencion`, o `node dist/tareas.js retencion` en el servidor).
 * Se puede correr varias veces: solo toca lo vencido.
 *
 *  - Archivos (reglas del dominio, `archivoVencido`): fotos del servicio N días después de cerrar
 *    sin reclamo, DPI N días después de subirlo y archivos que nadie usó en 24 h. Se borra el
 *    contenido del almacén; la fila queda como constancia, sin contenido.
 *  - Chat: se cierra por plazo y se borran los mensajes que pasaron la retención.
 *  - Acceso: sesiones, códigos y permisos de alta vencidos; conteos de límites por IP viejos.
 *  - Bandeja de avisos: más de `DIAS_AVISOS`.
 */

const SISTEMA: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }
const DIA_MS = 24 * 60 * 60 * 1000

/** Días que se guardan los avisos de la bandeja de salida. */
export const DIAS_AVISOS = 30

export interface ResumenRetencion {
  archivosBorrados: number
  chatsAlDia: number
  sesionesBorradas: number
  codigosBorrados: number
  permisosBorrados: number
  limitesBorrados: number
  avisosBorrados: number
}

function haceDias(ahora: string, dias: number) {
  return new Date(new Date(ahora).getTime() - dias * DIA_MS).toISOString()
}

export async function correrRetencion(deps: Dependencias): Promise<ResumenRetencion> {
  const ahora = deps.reloj()
  const db = deps.conexion.db

  // Vencimientos del negocio y chats al día (cierres por plazo, mensajes vencidos).
  await alDia(deps)
  const chats = await chatsAlDia(deps)

  // ---------- archivos ----------
  const filas = await db
    .select({ archivo: archivos, solicitud: solicitudes.datos })
    .from(archivos)
    .leftJoin(solicitudes, eq(solicitudes.id, archivos.solicitudId))
    .where(isNull(archivos.borradoEn))
  const vencidos = filas.filter((f) =>
    archivoVencido(f.archivo, f.solicitud as Solicitud | null, ahora, deps.fixo),
  )
  const porSolicitud = new Map<string, number>()
  for (const { archivo } of vencidos) {
    await deps.almacen.borrar(archivo.clave)
    await db.update(archivos).set({ borradoEn: ahora }).where(eq(archivos.id, archivo.id))
    if (archivo.solicitudId && archivo.vinculadoEn && archivo.proposito === 'foto_servicio') {
      porSolicitud.set(archivo.solicitudId, (porSolicitud.get(archivo.solicitudId) ?? 0) + 1)
    }
  }
  // Las fotos de un servicio se borran juntas: queda una línea en su bitácora.
  for (const [solicitudId, cantidad] of porSolicitud) {
    await registrarEvento(db, deps.generarId(), {
      en: ahora,
      actor: SISTEMA,
      accion: 'fotos_borradas',
      entidad: 'solicitud',
      entidadId: solicitudId,
      antes: null,
      despues: { cantidad, retencionDias: deps.fixo.retencionFotosDias },
    })
  }

  // ---------- acceso, límites y bandeja ----------
  const sesionesBorradas = await db
    .delete(sesiones)
    .where(lt(sesiones.expiraEn, ahora))
    .returning({ k: sesiones.tokenHash })
  const codigosBorrados = await db
    .delete(codigosAcceso)
    .where(lt(codigosAcceso.creadoEn, haceDias(ahora, 1)))
    .returning({ k: codigosAcceso.id })
  const permisosBorrados = await db
    .delete(permisosAlta)
    .where(lt(permisosAlta.expiraEn, ahora))
    .returning({ k: permisosAlta.tokenHash })
  const avisosBorrados = await db
    .delete(avisos)
    .where(lt(avisos.creadoEn, haceDias(ahora, DIAS_AVISOS)))
    .returning({ k: avisos.id })

  return {
    archivosBorrados: vencidos.length,
    chatsAlDia: chats.length,
    sesionesBorradas: sesionesBorradas.length,
    codigosBorrados: codigosBorrados.length,
    permisosBorrados: permisosBorrados.length,
    limitesBorrados: await limpiarLimites(deps),
    avisosBorrados: avisosBorrados.length,
  }
}
