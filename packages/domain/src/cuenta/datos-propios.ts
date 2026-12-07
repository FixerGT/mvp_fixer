import { z, type ZodError } from 'zod'
import { nombreClienteSchema } from '../acceso/esquemas'
import { MUNICIPIO_IDS, type MunicipioId } from '../catalogo/municipios'
import type { Cliente } from '../hogar/tipos'
import { diferencias } from '../util/diferencias'
import { esTelefonoGT, normalizarTelefono } from '../util/telefono'
import type { EventoNuevo } from '../solicitud/maquina'
import type { Actor, Proveedor, UsuarioInterno } from '../solicitud/tipos'

/**
 * Cada persona edita solo su cuenta. El equipo sigue editando el directorio por su lado;
 * aquí nadie cambia el rol, si está activa, ni la cuenta de otra persona.
 */

export type MisDatos =
  | { tipo: 'cliente'; nombre: string; telefono: string }
  | { tipo: 'proveedor'; nombre: string; telefono: string; municipios: MunicipioId[] }
  | { tipo: 'equipo'; nombre: string; telefono: string; rol: 'admin' | 'agente' }

export type GuardarMisDatosInput =
  | { tipo: 'cliente'; nombre: string }
  | { tipo: 'proveedor'; nombre: string; telefono: string; municipios: string[] }
  | { tipo: 'equipo'; nombre: string }

type ErrorDatos =
  | { codigo: 'SIN_PERMISO'; mensaje: string }
  | { codigo: 'DATOS_INVALIDOS'; mensaje: string; campos: Record<string, string> }

export type ResultadoDatos<T> = { ok: true; valor: T } | { ok: false; error: ErrorDatos }

export interface CambioPropio<T> {
  valor: T
  evento: EventoNuevo | null
}

const SIN_PERMISO: ErrorDatos = {
  codigo: 'SIN_PERMISO',
  mensaje: 'Solo puedes cambiar tus propios datos.',
}

const datosProveedorSchema = z.object({
  nombre: nombreClienteSchema,
  telefono: z
    .string()
    .transform(normalizarTelefono)
    .refine(esTelefonoGT, 'Escribe un teléfono de Guatemala de 8 dígitos.'),
  municipios: z
    .array(z.string())
    .min(1, 'Elige al menos un municipio.')
    .refine(
      (ids) => ids.every((id) => (MUNICIPIO_IDS as readonly string[]).includes(id)),
      'Elige un municipio de la lista.',
    ),
})

function camposDe(e: ZodError): Record<string, string> {
  const campos: Record<string, string> = {}
  for (const i of e.issues) {
    const k = String(i.path[0] ?? '_')
    campos[k] ??= i.message
  }
  return campos
}

function invalido(e: ZodError): ResultadoDatos<never> {
  return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos.', campos: camposDe(e) } }
}

function edicion(
  actor: Actor,
  entidad: EventoNuevo['entidad'],
  id: string,
  antes: Record<string, unknown> | null,
  despues: Record<string, unknown> | null,
  ahora: string,
): EventoNuevo | null {
  if (!antes || !despues) return null
  return { en: ahora, actor, accion: 'editar', entidad, entidadId: id, antes, despues }
}

export function actualizarDatosProveedor(
  actual: Proveedor,
  input: unknown,
  ctx: { actor: Actor; ahora: string },
): ResultadoDatos<CambioPropio<Proveedor>> {
  if (ctx.actor.tipo !== 'proveedor' || ctx.actor.id !== actual.id) {
    return { ok: false, error: SIN_PERMISO }
  }
  const p = datosProveedorSchema.safeParse(input)
  if (!p.success) return invalido(p.error)
  const nuevo: Proveedor = {
    ...actual,
    nombre: p.data.nombre,
    telefono: p.data.telefono,
    municipios: [...new Set(p.data.municipios)] as MunicipioId[],
  }
  const diff = diferencias(actual, nuevo)
  return {
    ok: true,
    valor: {
      valor: nuevo,
      evento: edicion(
        { ...ctx.actor, nombre: nuevo.nombre },
        'proveedor',
        actual.id,
        diff.antes,
        diff.despues,
        ctx.ahora,
      ),
    },
  }
}

export function actualizarNombreCliente(
  actual: Cliente,
  input: unknown,
  ctx: { actor: Actor; ahora: string },
): ResultadoDatos<CambioPropio<Cliente>> {
  if (ctx.actor.tipo !== 'cliente' || ctx.actor.id !== actual.id) {
    return { ok: false, error: SIN_PERMISO }
  }
  const p = z.object({ nombre: nombreClienteSchema }).safeParse(input)
  if (!p.success) return invalido(p.error)
  const nuevo: Cliente = { ...actual, nombre: p.data.nombre }
  const diff = diferencias(actual, nuevo)
  return {
    ok: true,
    valor: {
      valor: nuevo,
      evento: edicion(
        { ...ctx.actor, nombre: nuevo.nombre },
        'cliente',
        actual.id,
        diff.antes,
        diff.despues,
        ctx.ahora,
      ),
    },
  }
}

export function actualizarNombreEquipo(
  actual: UsuarioInterno,
  input: unknown,
  ctx: { actor: Actor; ahora: string },
): ResultadoDatos<CambioPropio<UsuarioInterno>> {
  const propio = (ctx.actor.tipo === 'admin' || ctx.actor.tipo === 'agente') && ctx.actor.id === actual.id
  if (!propio) return { ok: false, error: SIN_PERMISO }
  const p = z.object({ nombre: nombreClienteSchema }).safeParse(input)
  if (!p.success) return invalido(p.error)
  const nuevo: UsuarioInterno = { ...actual, nombre: p.data.nombre }
  const diff = diferencias(actual, nuevo)
  return {
    ok: true,
    valor: {
      valor: nuevo,
      evento: edicion(
        { ...ctx.actor, nombre: nuevo.nombre },
        'usuario',
        actual.id,
        diff.antes,
        diff.despues,
        ctx.ahora,
      ),
    },
  }
}

export function misDatosDe(origen: Cliente | Proveedor | UsuarioInterno, tipo: MisDatos['tipo']): MisDatos {
  if (tipo === 'cliente') {
    const c = origen as Cliente
    return { tipo, nombre: c.nombre, telefono: c.telefono }
  }
  if (tipo === 'proveedor') {
    const p = origen as Proveedor
    return { tipo, nombre: p.nombre, telefono: p.telefono, municipios: p.municipios }
  }
  const u = origen as UsuarioInterno
  return { tipo: 'equipo', nombre: u.nombre, telefono: u.telefono, rol: u.rol }
}
