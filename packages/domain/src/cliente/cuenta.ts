import { z } from 'zod'
import { nombreClienteSchema } from '../acceso/esquemas'
import type { Cliente } from '../hogar/tipos'
import type { Actor, TipoActor } from '../solicitud/tipos'
import type { EventoNuevo } from '../solicitud/maquina'
import { esTelefonoGT, normalizarTelefono } from '../util/telefono'

/**
 * Cuentas de cliente que abre el equipo cuando alguien llama por teléfono.
 *
 * - El equipo (agente o admin) abre la cuenta con nombre y teléfono, sin código: el cliente
 *   está al teléfono. Queda en la bitácora quién la abrió y que fue por llamada.
 * - El aviso de privacidad lo acepta el cliente, nunca el equipo. Una cuenta abierta por el
 *   equipo queda con la privacidad pendiente; la primera vez que el cliente entra con su
 *   teléfono y su código, se le pide (y su nombre completo, si falta). Solo una vez.
 * - Las cuentas que abre el propio cliente aceptan el aviso en cada solicitud, como siempre.
 */

/** Cómo se abrió la cuenta cuando no la abrió el cliente. */
export interface AltaPorEquipo {
  canal: 'telefono'
  por: Actor
  en: string
}

/** Quién del equipo puede actuar a nombre de un cliente que llamó. */
export const ROLES_POR_CLIENTE: readonly TipoActor[] = ['agente', 'admin']

export function puedeActuarPorCliente(actor: Pick<Actor, 'tipo'>): boolean {
  return ROLES_POR_CLIENTE.includes(actor.tipo)
}

const telefonoClienteSchema = z
  .string()
  .transform(normalizarTelefono)
  .refine(esTelefonoGT, 'Escribe un teléfono de Guatemala de 8 dígitos.')

export const clientePorEquipoSchema = z.object({
  nombre: nombreClienteSchema,
  telefono: telefonoClienteSchema,
})

export type ClientePorEquipoInput = z.input<typeof clientePorEquipoSchema>

/** Nombre y apellido: al menos dos palabras de dos letras o más. */
export function esNombreCompleto(nombre: string): boolean {
  return nombre.trim().split(/\s+/).filter((p) => p.length >= 2).length >= 2
}

export const nombreCompletoSchema = nombreClienteSchema.refine(
  esNombreCompleto,
  'Escribe tu nombre y tu apellido.',
)

/** Lo que el cliente confirma al entrar por primera vez a una cuenta que abrió el equipo. */
export const completarCuentaSchema = z.object({
  nombre: nombreCompletoSchema,
  aceptaPrivacidad: z.literal(true, { error: 'Necesitamos que aceptes el aviso de privacidad.' }),
})

export type CompletarCuentaInput = z.input<typeof completarCuentaSchema>

export type PendienteCuenta = 'nombre' | 'privacidad'

/**
 * Lo que falta pedirle al cliente al entrar. Solo aplica a cuentas con la privacidad pendiente
 * (`privacidadAceptadaEn === null`): las abre el equipo. Una vez aceptada, no se vuelve a pedir.
 */
export function pendientesAlEntrar(
  c: Pick<Cliente, 'nombre' | 'privacidadAceptadaEn'>,
): PendienteCuenta[] {
  if (c.privacidadAceptadaEn !== null) return []
  return esNombreCompleto(c.nombre) ? ['privacidad'] : ['nombre', 'privacidad']
}

export type ErrorCuenta =
  | { codigo: 'SIN_PERMISO'; mensaje: string }
  | { codigo: 'DATOS_INVALIDOS'; mensaje: string; campos: Record<string, string> }

export type ResultadoCuenta<T> = { ok: true; valor: T } | { ok: false; error: ErrorCuenta }

function camposDe(e: z.ZodError): Record<string, string> {
  const campos: Record<string, string> = {}
  for (const i of e.issues) campos[i.path.join('.') || '_'] ??= i.message
  return campos
}

function invalido(mensaje: string, campos: Record<string, string>): { ok: false; error: ErrorCuenta } {
  return { ok: false, error: { codigo: 'DATOS_INVALIDOS', mensaje, campos } }
}

/**
 * El equipo abre la cuenta de un cliente que llamó. No hay código: el teléfono lo dicta el
 * cliente en la llamada. Si ese teléfono ya tiene cuenta, se usa la que existe.
 */
export function crearClientePorEquipo(
  input: ClientePorEquipoInput,
  ctx: { actor: Actor; ahora: string; id: string; clientes: readonly Cliente[] },
): ResultadoCuenta<{ cliente: Cliente; evento: EventoNuevo }> {
  if (!puedeActuarPorCliente(ctx.actor)) {
    return {
      ok: false,
      error: { codigo: 'SIN_PERMISO', mensaje: 'Solo el equipo puede abrir cuentas por teléfono.' },
    }
  }
  const p = clientePorEquipoSchema.safeParse(input)
  if (!p.success) return invalido('Revisa el nombre y el teléfono.', camposDe(p.error))
  if (ctx.clientes.some((c) => c.telefono === p.data.telefono)) {
    const mensaje = 'Ese teléfono ya tiene cuenta. Búscalo y elígelo.'
    return invalido(mensaje, { telefono: mensaje })
  }
  const cliente: Cliente = {
    id: ctx.id,
    nombre: p.data.nombre,
    telefono: p.data.telefono,
    correo: null,
    altaPorEquipo: { canal: 'telefono', por: ctx.actor, en: ctx.ahora },
    privacidadAceptadaEn: null,
  }
  return {
    ok: true,
    valor: {
      cliente,
      evento: {
        en: ctx.ahora,
        actor: ctx.actor,
        accion: 'crear_por_llamada',
        entidad: 'cliente',
        entidadId: cliente.id,
        antes: null,
        despues: { nombre: cliente.nombre, origen: 'llamada' },
      },
    },
  }
}

/**
 * El cliente confirma su nombre y acepta el aviso de privacidad. Solo el propio cliente:
 * el equipo no puede aceptar por él. Si ya lo aceptó, no cambia nada (`evento: null`).
 */
export function completarCuenta(
  cliente: Cliente,
  input: CompletarCuentaInput,
  ctx: { actor: Actor; ahora: string },
): ResultadoCuenta<{ cliente: Cliente; evento: EventoNuevo | null }> {
  if (ctx.actor.tipo !== 'cliente' || ctx.actor.id !== cliente.id) {
    return {
      ok: false,
      error: { codigo: 'SIN_PERMISO', mensaje: 'El aviso de privacidad lo acepta el cliente desde su teléfono.' },
    }
  }
  if (pendientesAlEntrar(cliente).length === 0) return { ok: true, valor: { cliente, evento: null } }
  const p = completarCuentaSchema.safeParse(input)
  if (!p.success) return invalido('Revisa tus datos.', camposDe(p.error))
  const nuevo: Cliente = { ...cliente, nombre: p.data.nombre, privacidadAceptadaEn: ctx.ahora }
  const cambioNombre = cliente.nombre !== nuevo.nombre
  return {
    ok: true,
    valor: {
      cliente: nuevo,
      evento: {
        en: ctx.ahora,
        actor: { tipo: 'cliente', id: cliente.id, nombre: nuevo.nombre },
        accion: 'aceptar_privacidad',
        entidad: 'cliente',
        entidadId: cliente.id,
        antes: { privacidad: 'pendiente', ...(cambioNombre ? { nombre: cliente.nombre } : {}) },
        despues: { privacidad: 'aceptada', ...(cambioNombre ? { nombre: nuevo.nombre } : {}) },
      },
    },
  }
}
