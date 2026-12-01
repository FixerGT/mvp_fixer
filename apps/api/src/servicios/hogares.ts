import {
  conVerificacionAlGuardar,
  diferencias,
  hogarSchema,
  puedeGuardarHogar,
  requiereBitacoraDireccion,
  sinPinParaBitacora,
  verificarHogar as verificarHogarDominio,
  verificarHogarSchema,
  vistaHogar,
  type Actor,
  type Cliente,
  type Hogar,
  type HogarVisible,
  type Lector,
  type VerificacionHogar,
} from '@fixer/domain'
import { and, asc, eq, ilike, or } from 'drizzle-orm'
import type { Ejecutor } from '../db/conexion'
import { clientes, hogares, hogaresPrivado, solicitudes } from '../db/esquema'
import {
  datosInvalidos,
  esEquipo,
  falla,
  ok,
  registrarEvento,
  type Dependencias,
  type Resultado,
} from './base'
import { clienteDeFila, filasDeHogar, hogarDeFilas } from './mapeo'

/**
 * Clientes y casas. La privacidad de la dirección y el pin la decide `vistaHogar()` del dominio
 * según quién lee y el momento del servicio; aquí solo se lee la fila privada para armar esa vista.
 */

export function lectorDe(actor: Actor): Lector | null {
  return actor.tipo === 'sistema' ? null : { tipo: actor.tipo, id: actor.id }
}

/** Texto para ILIKE sin comodines del usuario. */
export function patron(texto: string): string {
  return `%${texto.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

export async function hogarCompleto(
  db: Ejecutor,
  id: string,
  bloquear = false,
): Promise<Hogar | null> {
  const consulta = db
    .select()
    .from(hogares)
    .innerJoin(hogaresPrivado, eq(hogaresPrivado.hogarId, hogares.id))
    .where(eq(hogares.id, id))
  const [f] = bloquear ? await consulta.for('update', { of: hogares }) : await consulta
  return f ? hogarDeFilas(f.hogares, f.hogares_privado) : null
}

async function guardarFilasHogar(db: Ejecutor, h: Hogar, nuevo: boolean) {
  const f = filasDeHogar(h)
  if (nuevo) {
    await db.insert(hogares).values(f.hogar)
    await db.insert(hogaresPrivado).values(f.privado)
    return
  }
  await db.update(hogares).set(f.hogar).where(eq(hogares.id, h.id))
  await db.update(hogaresPrivado).set(f.privado).where(eq(hogaresPrivado.hogarId, h.id))
}

// ---------- clientes ----------

export async function buscarClientes(
  deps: Dependencias,
  actor: Actor,
  texto?: string,
): Promise<Cliente[]> {
  if (!esEquipo(actor)) return []
  const t = texto?.trim()
  const db = deps.conexion.db
  const filas = await db
    .select()
    .from(clientes)
    .where(
      t
        ? or(
            ilike(clientes.nombre, patron(t)),
            ilike(clientes.telefono, patron(t)),
            ilike(clientes.correo, patron(t)),
          )
        : undefined,
    )
    .orderBy(asc(clientes.creadoEn))
  return filas.map(clienteDeFila)
}

/** El propio cliente o nuestro equipo. */
export function puedeVerCliente(actor: Actor, clienteId: string): boolean {
  return esEquipo(actor) || (actor.tipo === 'cliente' && actor.id === clienteId)
}

export async function obtenerCliente(
  deps: Dependencias,
  actor: Actor,
  id: string,
): Promise<Cliente | null> {
  if (!puedeVerCliente(actor, id)) return null
  const [f] = await deps.conexion.db.select().from(clientes).where(eq(clientes.id, id))
  return f ? clienteDeFila(f) : null
}

/**
 * Casas activas del cliente. El cliente ve las suyas completas. Si las abre el equipo, cada casa
 * con dirección queda en la bitácora (`vio_direccion`), igual que al abrir una sola.
 */
export async function listarHogares(
  deps: Dependencias,
  actor: Actor,
  clienteId: string,
): Promise<Hogar[]> {
  if (!puedeVerCliente(actor, clienteId)) return []
  const db = deps.conexion.db
  const filas = await db
    .select()
    .from(hogares)
    .innerJoin(hogaresPrivado, eq(hogaresPrivado.hogarId, hogares.id))
    .where(and(eq(hogares.clienteId, clienteId), eq(hogares.archivada, false)))
    .orderBy(asc(hogares.creadaEn))
  const lista = filas.map((f) => hogarDeFilas(f.hogares, f.hogares_privado))
  if (esEquipo(actor)) {
    for (const h of lista) await registrarVioDireccion(deps, db, actor, h.id, null)
  }
  return lista
}

async function registrarVioDireccion(
  deps: Dependencias,
  db: Ejecutor,
  actor: Actor,
  hogarId: string,
  solicitudId: string | null,
) {
  await registrarEvento(db, deps.generarId(), {
    en: deps.reloj(),
    actor,
    accion: 'vio_direccion',
    entidad: 'hogar',
    entidadId: hogarId,
    antes: null,
    despues: { solicitudId },
  })
}

export async function guardarHogar(
  deps: Dependencias,
  actor: Actor,
  h: unknown,
): Promise<Resultado<Hogar>> {
  const val = hogarSchema.safeParse(h)
  if (!val.success) return datosInvalidos(val.error, 'Revisa los datos de la casa')
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const previo = await hogarCompleto(tx, val.data.id, true)
    const permiso = puedeGuardarHogar(actor, val.data, previo)
    if (!permiso.ok) return falla('SIN_PERMISO', permiso.mensaje)
    const [cliente] = await tx
      .select({ id: clientes.id })
      .from(clientes)
      .where(eq(clientes.id, val.data.clienteId))
    if (!cliente) return falla('NO_ENCONTRADA', 'No encontramos al cliente.')
    const nueva: Hogar = conVerificacionAlGuardar(previo, {
      ...val.data,
      actualizadaEn: ahora,
      creadaEn: previo?.creadaEn ?? ahora,
    })
    const { antes, despues } = previo
      ? diferencias(previo, nueva)
      : { antes: null, despues: { ...nueva } as Record<string, unknown> }
    if (previo && !despues) return ok(previo)
    await guardarFilasHogar(tx, nueva, !previo)
    await registrarEvento(tx, deps.generarId(), {
      en: ahora,
      actor,
      accion: previo ? 'editar' : 'crear',
      entidad: 'hogar',
      entidadId: nueva.id,
      antes: sinPinParaBitacora(antes),
      despues: sinPinParaBitacora(despues),
    })
    return ok(nueva)
  })
}

export async function archivarHogar(
  deps: Dependencias,
  actor: Actor,
  id: string,
): Promise<Resultado<Hogar>> {
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const hogar = await hogarCompleto(tx, id, true)
    if (!hogar) return falla('NO_ENCONTRADA', 'No encontramos la casa.')
    const dueno = actor.tipo === 'cliente' && hogar.clienteId === actor.id
    if (!dueno && !esEquipo(actor)) return falla('SIN_PERMISO', 'No puedes archivar esta casa.')
    const nueva = { ...hogar, archivada: true, actualizadaEn: ahora }
    await tx
      .update(hogares)
      .set({ archivada: true, actualizadaEn: ahora })
      .where(eq(hogares.id, id))
    await registrarEvento(tx, deps.generarId(), {
      en: ahora,
      actor,
      accion: 'archivar',
      entidad: 'hogar',
      entidadId: id,
      antes: { archivada: false },
      despues: { archivada: true },
    })
    return ok(nueva)
  })
}

/** La casa como la puede ver este actor (dirección y pin según `vistaHogar`). */
export async function obtenerHogarPara(
  deps: Dependencias,
  actor: Actor,
  hogarId: string,
  solicitudId: string | null,
): Promise<HogarVisible | null> {
  const lector = lectorDe(actor)
  if (!lector) return null
  const db = deps.conexion.db
  const hogar = await hogarCompleto(db, hogarId)
  if (!hogar) return null
  let solicitud = null
  if (solicitudId) {
    const [f] = await db
      .select({ datos: solicitudes.datos })
      .from(solicitudes)
      .where(eq(solicitudes.id, solicitudId))
    solicitud = f?.datos ?? null
  }
  // Una persona del personal solo ve casas de servicios que tiene asignados (`vistaHogar` lo revisa).
  if (lector.tipo === 'cliente' && hogar.clienteId !== lector.id) return null
  if (lector.tipo === 'proveedor' && solicitud?.proveedorId !== lector.id) return null
  const visible = vistaHogar(hogar, solicitud, lector, deps.reloj())
  if (requiereBitacoraDireccion(lector) && visible.privado != null) {
    await registrarVioDireccion(deps, db, actor, hogarId, solicitudId)
  }
  return visible
}

export async function verificarHogar(
  deps: Dependencias,
  actor: Actor,
  hogarId: string,
  input: unknown,
): Promise<Resultado<VerificacionHogar>> {
  const p = verificarHogarSchema.safeParse(input)
  if (!p.success) {
    return falla('DATOS_INVALIDOS', 'Elige cómo verificaste la casa.', {
      metodo: 'Elige cómo la verificaste',
    })
  }
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const hogar = await hogarCompleto(tx, hogarId, true)
    if (!hogar) return falla('NO_ENCONTRADA', 'No encontramos la casa.')
    const r = verificarHogarDominio(hogar, p.data, { actor, ahora })
    if (!r.ok) return { ok: false as const, error: r.error }
    await tx
      .update(hogares)
      .set({ verificacion: { valor: r.valor.hogar.verificacion ?? null } })
      .where(eq(hogares.id, hogarId))
    await registrarEvento(tx, deps.generarId(), r.valor.evento)
    return ok(r.valor.hogar.verificacion!)
  })
}

export async function verificacionHogar(
  deps: Dependencias,
  actor: Actor,
  hogarId: string,
): Promise<VerificacionHogar | null> {
  const [f] = await deps.conexion.db
    .select({ clienteId: hogares.clienteId, verificacion: hogares.verificacion })
    .from(hogares)
    .where(eq(hogares.id, hogarId))
  if (!f || !puedeVerCliente(actor, f.clienteId)) return null
  return f.verificacion?.valor ?? null
}
