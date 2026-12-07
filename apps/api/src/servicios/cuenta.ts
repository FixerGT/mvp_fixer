import {
  actualizarDatosProveedor,
  actualizarNombreCliente,
  actualizarNombreEquipo,
  misDatosDe,
  type Actor,
  type MisDatos,
} from '@fixer/domain'
import { eq } from 'drizzle-orm'
import { clientes, proveedores, usuarios } from '../db/esquema'
import { falla, registrarEvento, type Dependencias, type Resultado } from './base'
import { clienteDeFila, proveedorDeFila, usuarioDeFila } from './mapeo'

const NO_CUENTA = falla('NO_ENCONTRADA', 'No encontramos tu cuenta.')

/** Lo que ve quien entró, para editarlo. */
export async function leerCuenta(deps: Dependencias, actor: Actor): Promise<Resultado<MisDatos>> {
  const db = deps.conexion.db
  if (actor.tipo === 'cliente') {
    const [f] = await db.select().from(clientes).where(eq(clientes.id, actor.id))
    return f ? { ok: true, valor: misDatosDe(clienteDeFila(f), 'cliente') } : NO_CUENTA
  }
  if (actor.tipo === 'proveedor') {
    const [f] = await db.select().from(proveedores).where(eq(proveedores.id, actor.id))
    return f ? { ok: true, valor: misDatosDe(proveedorDeFila(f), 'proveedor') } : NO_CUENTA
  }
  if (actor.tipo === 'admin' || actor.tipo === 'agente') {
    const [f] = await db.select().from(usuarios).where(eq(usuarios.id, actor.id))
    return f ? { ok: true, valor: misDatosDe(usuarioDeFila(f), 'equipo') } : NO_CUENTA
  }
  return falla('SIN_PERMISO', 'Solo puedes cambiar tus propios datos.')
}

/** Guarda el nombre (y, en el personal, teléfono y municipios) de quien entró. */
export async function guardarCuenta(
  deps: Dependencias,
  actor: Actor,
  entrada: unknown,
): Promise<Resultado<MisDatos>> {
  const ctx = { actor, ahora: deps.reloj() }
  return deps.conexion.db.transaction(async (tx) => {
    if (actor.tipo === 'proveedor') {
      const [f] = await tx.select().from(proveedores).where(eq(proveedores.id, actor.id)).for('update')
      if (!f) return NO_CUENTA
      const actual = proveedorDeFila(f)
      const r = actualizarDatosProveedor(actual, entrada, ctx)
      if (!r.ok) return r
      const nuevo = r.valor.valor
      const [otro] = await tx
        .select({ id: proveedores.id })
        .from(proveedores)
        .where(eq(proveedores.telefono, nuevo.telefono))
      if (otro && otro.id !== nuevo.id) {
        const mensaje = 'Ese teléfono ya es de otra persona.'
        return falla('DATOS_INVALIDOS', mensaje, { telefono: mensaje })
      }
      if (r.valor.evento) {
        await registrarEvento(tx, deps.generarId(), r.valor.evento)
        await tx
          .update(proveedores)
          .set({ nombre: nuevo.nombre, telefono: nuevo.telefono, municipios: nuevo.municipios })
          .where(eq(proveedores.id, nuevo.id))
      }
      return { ok: true, valor: misDatosDe(nuevo, 'proveedor') }
    }
    if (actor.tipo === 'cliente') {
      const [f] = await tx.select().from(clientes).where(eq(clientes.id, actor.id)).for('update')
      if (!f) return NO_CUENTA
      const actual = clienteDeFila(f)
      const r = actualizarNombreCliente(actual, entrada, ctx)
      if (!r.ok) return r
      const nuevo = r.valor.valor
      if (r.valor.evento) {
        await registrarEvento(tx, deps.generarId(), r.valor.evento)
        await tx.update(clientes).set({ nombre: nuevo.nombre }).where(eq(clientes.id, nuevo.id))
      }
      return { ok: true, valor: misDatosDe(nuevo, 'cliente') }
    }
    if (actor.tipo === 'admin' || actor.tipo === 'agente') {
      const [f] = await tx.select().from(usuarios).where(eq(usuarios.id, actor.id)).for('update')
      if (!f) return NO_CUENTA
      const actual = usuarioDeFila(f)
      const r = actualizarNombreEquipo(actual, entrada, ctx)
      if (!r.ok) return r
      const nuevo = r.valor.valor
      if (r.valor.evento) {
        await registrarEvento(tx, deps.generarId(), r.valor.evento)
        await tx.update(usuarios).set({ nombre: nuevo.nombre }).where(eq(usuarios.id, nuevo.id))
      }
      return { ok: true, valor: misDatosDe(nuevo, 'equipo') }
    }
    return falla('SIN_PERMISO', 'Solo puedes cambiar tus propios datos.')
  })
}
