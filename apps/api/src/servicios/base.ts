import type { ResultadoRepo, ErrorRepo } from '@fixer/data'
import type { Actor, EventoNuevo, FixoConfig } from '@fixer/domain'
import type { ZodError } from 'zod'
import type { EnviadorCodigos } from '../acceso/enviador'
import type { ConfigApi } from '../config'
import type { Conexion, Ejecutor } from '../db/conexion'
import { bitacora } from '../db/esquema'

/** Todo lo que la API necesita de afuera. Las pruebas cambian el reloj, los ids y el código. */
export interface Dependencias {
  conexion: Conexion
  config: ConfigApi
  fixo: FixoConfig
  reloj: () => string
  generarId: () => string
  generarCodigo: () => string
  enviador: EnviadorCodigos
  /** Una línea por petición, sin datos personales. */
  registro: (linea: string) => void
}

export type Resultado<T> = ResultadoRepo<T>

export const ok = <T>(valor: T): Resultado<T> => ({ ok: true, valor })

export function falla<C extends ErrorRepo['codigo']>(
  codigo: C,
  mensaje: string,
  campos?: Record<string, string>,
): { ok: false; error: ErrorRepo } {
  if (codigo === 'DATOS_INVALIDOS')
    return { ok: false, error: { codigo, mensaje, campos: campos ?? {} } }
  return { ok: false, error: { codigo, mensaje } as ErrorRepo }
}

export const SIN_SESION = falla('SIN_SESION', 'Tu sesión venció. Vuelve a entrar con tu teléfono.')
export const SIN_PERMISO = falla('SIN_PERMISO', 'No tienes permiso para esto.')

export function camposDeError(e: ZodError): Record<string, string> {
  const campos: Record<string, string> = {}
  for (const i of e.issues) {
    const k = i.path.join('.') || '_'
    campos[k] ??= i.message
  }
  return campos
}

export function datosInvalidos(e: ZodError, mensaje = 'Revisa los datos.') {
  return falla('DATOS_INVALIDOS', mensaje, camposDeError(e))
}

export const esEquipo = (a: Pick<Actor, 'tipo'> | null): boolean =>
  a?.tipo === 'agente' || a?.tipo === 'admin'

/** Agrega un evento a la bitácora (la base no deja editarlo ni borrarlo después). */
export async function registrarEvento(db: Ejecutor, id: string, e: EventoNuevo): Promise<void> {
  await db.insert(bitacora).values({
    id,
    en: e.en,
    actor: e.actor,
    accion: e.accion,
    entidad: e.entidad,
    entidadId: e.entidadId,
    antes: e.antes,
    despues: e.despues,
  })
}
