import {
  diferencias,
  esTelefonoGT,
  MUNICIPIO_IDS,
  OFICIOS,
  normalizarTelefono,
  type Actor,
  type EntidadBitacora,
  type EventoBitacora,
  type OficioId,
  type Proveedor,
  type ServicioCatalogo,
  type UsuarioInterno,
} from '@fixer/domain'
import { asc, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import type { Ejecutor } from '../db/conexion'
import { bitacora, proveedores, servicios, usuarios } from '../db/esquema'
import {
  datosInvalidos,
  esEquipo,
  falla,
  ok,
  registrarEvento,
  type Dependencias,
  type Resultado,
} from './base'
import { eventoDeFila, proveedorDeFila, usuarioDeFila } from './mapeo'

/**
 * Catálogo de servicios, personal y equipo, y la bitácora. Cambiar cualquiera es solo de admin
 * y deja el antes y el después en la bitácora (como en el mock).
 */

// Validación de entrada de lo que solo cambia un admin. Las reglas de negocio no viven aquí.
const servicioSchema = z.object({
  id: z.string().min(1).max(64),
  oficio: z.enum(OFICIOS.map((o) => o.id) as [OficioId, ...OficioId[]]),
  nombre: z.string().trim().min(1).max(80),
  descripcion: z.string().trim().max(300),
  tipo: z.enum(['base', 'extra']),
  precioDesdeCentavos: z.number().int().nonnegative().nullable(),
  minutosMinimos: z
    .number()
    .int()
    .nonnegative()
    .max(24 * 60),
  activo: z.boolean(),
})

const proveedorSchema = z.object({
  id: z.string().min(1).max(64),
  nombre: z.string().trim().min(2).max(80),
  telefono: z.string(),
  municipios: z.array(z.enum(MUNICIPIO_IDS)).max(30),
  activo: z.boolean(),
  foto: z.string().max(200_000).nullable(),
  identidadVerificadaEn: z.string().nullable(),
  reclamosPerdidos: z.number().int().nonnegative(),
})

const usuarioSchema = z.object({
  id: z.string().min(1).max(64),
  nombre: z.string().trim().min(2).max(80),
  telefono: z.string(),
  rol: z.enum(['admin', 'agente']),
  activo: z.boolean(),
})

async function cambio(
  db: Ejecutor,
  deps: Dependencias,
  actor: Actor,
  entidad: EntidadBitacora,
  previo: object | null,
  valor: { id: string },
): Promise<boolean> {
  const { antes, despues } = previo
    ? diferencias(previo as Record<string, unknown>, valor as Record<string, unknown>)
    : { antes: null, despues: { ...valor } as Record<string, unknown> }
  if (previo && !despues) return false
  await registrarEvento(db, deps.generarId(), {
    en: deps.reloj(),
    actor,
    accion: previo ? 'editar' : 'crear',
    entidad,
    entidadId: valor.id,
    antes,
    despues,
  })
  return true
}

const soloAdmin = () => falla('SIN_PERMISO', 'Solo un admin puede cambiar esto.')

function telefonoValido(
  telefono: string,
): { ok: true; telefono: string } | { ok: false; mensaje: string } {
  const t = normalizarTelefono(telefono)
  return esTelefonoGT(t)
    ? { ok: true, telefono: t }
    : { ok: false, mensaje: 'Escribe un teléfono de Guatemala de 8 dígitos.' }
}

// ---------- servicios ----------

export async function listarServicios(deps: Dependencias): Promise<ServicioCatalogo[]> {
  const filas = await deps.conexion.db
    .select({ datos: servicios.datos })
    .from(servicios)
    .orderBy(asc(servicios.orden))
  return filas.map((f) => f.datos)
}

export async function guardarServicio(
  deps: Dependencias,
  actor: Actor,
  entrada: unknown,
): Promise<Resultado<ServicioCatalogo>> {
  if (actor.tipo !== 'admin') return soloAdmin()
  const p = servicioSchema.safeParse(entrada)
  if (!p.success) return datosInvalidos(p.error)
  const valor: ServicioCatalogo = p.data
  return deps.conexion.db.transaction(async (tx) => {
    const [f] = await tx.select().from(servicios).where(eq(servicios.id, valor.id)).for('update')
    if (!(await cambio(tx, deps, actor, 'servicio', f?.datos ?? null, valor))) return ok(valor)
    if (f)
      await tx
        .update(servicios)
        .set({ activo: valor.activo, datos: valor })
        .where(eq(servicios.id, valor.id))
    else {
      const total = (await tx.select({ id: servicios.id }).from(servicios)).length
      await tx
        .insert(servicios)
        .values({ id: valor.id, orden: total, activo: valor.activo, datos: valor })
    }
    return ok(valor)
  })
}

// ---------- personal (proveedores) ----------

/**
 * El equipo ve todo. Los demás (cliente, personal, enlace de seguimiento) solo ven el nombre y lo
 * público: el teléfono de una persona del personal no sale de Fixer.
 */
export async function listarProveedores(
  deps: Dependencias,
  actor: Actor | null,
): Promise<Proveedor[]> {
  const filas = await deps.conexion.db.select().from(proveedores).orderBy(asc(proveedores.nombre))
  const lista = filas.map(proveedorDeFila)
  if (esEquipo(actor)) return lista
  // Quien no es del equipo no ve el teléfono ni el desempeño interno. Sin sesión (enlace de
  // seguimiento) tampoco el apellido ni dónde trabaja.
  return lista.map((p) => ({
    ...p,
    telefono: '',
    reclamosPerdidos: 0,
    ...(actor ? {} : { nombre: p.nombre.split(/\s+/)[0] ?? p.nombre, municipios: [] }),
  }))
}

export async function guardarProveedor(
  deps: Dependencias,
  actor: Actor,
  entrada: unknown,
): Promise<Resultado<Proveedor>> {
  if (actor.tipo !== 'admin') return soloAdmin()
  const p = proveedorSchema.safeParse(entrada)
  if (!p.success) return datosInvalidos(p.error)
  const tel = telefonoValido(p.data.telefono)
  if (!tel.ok) return falla('DATOS_INVALIDOS', tel.mensaje, { telefono: tel.mensaje })
  const valor: Proveedor = { ...p.data, telefono: tel.telefono }
  return deps.conexion.db.transaction(async (tx) => {
    const [f] = await tx
      .select()
      .from(proveedores)
      .where(eq(proveedores.id, valor.id))
      .for('update')
    const [otro] = await tx
      .select({ id: proveedores.id })
      .from(proveedores)
      .where(eq(proveedores.telefono, valor.telefono))
    if (otro && otro.id !== valor.id) {
      const mensaje = 'Ese teléfono ya es de otra persona del personal.'
      return falla('DATOS_INVALIDOS', mensaje, { telefono: mensaje })
    }
    if (!(await cambio(tx, deps, actor, 'proveedor', f ? proveedorDeFila(f) : null, valor)))
      return ok(valor)
    if (f) await tx.update(proveedores).set(valor).where(eq(proveedores.id, valor.id))
    else await tx.insert(proveedores).values(valor)
    return ok(valor)
  })
}

// ---------- equipo (usuarios internos) ----------

export async function listarUsuarios(deps: Dependencias, actor: Actor): Promise<UsuarioInterno[]> {
  if (!esEquipo(actor)) return []
  const filas = await deps.conexion.db.select().from(usuarios).orderBy(asc(usuarios.nombre))
  return filas.map(usuarioDeFila)
}

export async function guardarUsuario(
  deps: Dependencias,
  actor: Actor,
  entrada: unknown,
): Promise<Resultado<UsuarioInterno>> {
  const p = usuarioSchema.safeParse(entrada)
  if (!p.success) return datosInvalidos(p.error)
  // El equipo entra con su teléfono y un código: tiene que ser válido y de una sola persona.
  const tel = telefonoValido(p.data.telefono)
  if (!tel.ok) return falla('DATOS_INVALIDOS', tel.mensaje, { telefono: tel.mensaje })
  if (actor.tipo !== 'admin') return soloAdmin()
  const valor: UsuarioInterno = { ...p.data, telefono: tel.telefono }
  return deps.conexion.db.transaction(async (tx) => {
    const [f] = await tx.select().from(usuarios).where(eq(usuarios.id, valor.id)).for('update')
    const [otro] = await tx
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(eq(usuarios.telefono, valor.telefono))
    if (otro && otro.id !== valor.id) {
      const mensaje = 'Ese teléfono ya es de otra persona del equipo.'
      return falla('DATOS_INVALIDOS', mensaje, { telefono: mensaje })
    }
    if (!(await cambio(tx, deps, actor, 'usuario', f ? usuarioDeFila(f) : null, valor)))
      return ok(valor)
    if (f) await tx.update(usuarios).set(valor).where(eq(usuarios.id, valor.id))
    else await tx.insert(usuarios).values(valor)
    return ok(valor)
  })
}

// ---------- bitácora ----------

/** Del más nuevo al más viejo. Solo el equipo. */
export async function listarBitacora(
  deps: Dependencias,
  actor: Actor,
  filtro: { entidadId?: string },
): Promise<EventoBitacora[]> {
  if (!esEquipo(actor)) return []
  const filas = await deps.conexion.db
    .select()
    .from(bitacora)
    .where(filtro.entidadId ? eq(bitacora.entidadId, filtro.entidadId) : undefined)
    .orderBy(desc(bitacora.secuencia))
    .limit(1000)
  return filas.map(eventoDeFila)
}
