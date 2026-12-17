import type { Actor } from '@fixer/domain'
import { eq, inArray, sql } from 'drizzle-orm'
import {
  avisosLeidos,
  clientes,
  codigosAcceso,
  creditos,
  datosFacturaClientes,
  facturas,
  favoritas,
  hogares,
  hogaresPrivado,
  mensajes,
  preferenciasHogar,
  quejas,
  recurrencias,
  sesiones,
  solicitudes,
} from '../db/esquema'
import { falla, ok, registrarEvento, type Dependencias, type Resultado } from './base'

/** Estados en los que todavía hay algo en marcha: mientras tanto no se puede borrar la cuenta. */
const ABIERTOS = ['solicitada', 'cotizada', 'confirmada', 'asignada', 'en_curso', 'finalizada', 'en_disputa']

const SOLO_CLIENTE = falla('SIN_PERMISO', 'Solo el titular de la cuenta puede hacer esto.')

/** Todos los datos del titular, para que se los lleve (derecho de acceso). Sin secretos ni datos de terceros. */
export async function exportarCuenta(deps: Dependencias, actor: Actor): Promise<Resultado<Record<string, unknown>>> {
  if (actor.tipo !== 'cliente') return SOLO_CLIENTE
  const db = deps.conexion.db
  const [cliente] = await db.select().from(clientes).where(eq(clientes.id, actor.id))
  if (!cliente) return falla('NO_ENCONTRADA', 'No encontramos tu cuenta.')
  const casas = await db.select().from(hogares).where(eq(hogares.clienteId, actor.id))
  const privados = casas.length
    ? await db.select().from(hogaresPrivado).where(inArray(hogaresPrivado.hogarId, casas.map((h) => h.id)))
    : []
  const servicios = await db.select({ datos: solicitudes.datos }).from(solicitudes).where(eq(solicitudes.clienteId, actor.id))
  const ids = servicios.map((s) => s.datos.id)
  const conversaciones = ids.length ? await db.select({ datos: mensajes.datos }).from(mensajes).where(inArray(mensajes.solicitudId, ids)) : []
  const [datosFactura] = await db.select().from(datosFacturaClientes).where(eq(datosFacturaClientes.clienteId, actor.id))
  return ok({
    generadoEn: deps.reloj(),
    cuenta: { nombre: cliente.nombre, telefono: cliente.telefono, correo: cliente.correo, creadaEn: cliente.creadoEn },
    casas: casas.map((h) => ({ ...h, privado: privados.find((p) => p.hogarId === h.id) ?? null })),
    servicios: servicios.map((s) => {
      // El enlace de pago y el código de llegada no son datos del titular: no se exportan.
      const { token: _token, verificacion: _v, ...resto } = s.datos as unknown as Record<string, unknown>
      void _token
      void _v
      return resto
    }),
    mensajes: conversaciones.map((m) => m.datos),
    creditos: (await db.select({ datos: creditos.datos }).from(creditos).where(eq(creditos.clienteId, actor.id))).map((c) => c.datos),
    facturas: ids.length ? (await db.select({ datos: facturas.datos }).from(facturas).where(inArray(facturas.solicitudId, ids))).map((f) => f.datos) : [],
    quejas: (await db.select({ datos: quejas.datos }).from(quejas).where(eq(quejas.clienteId, actor.id))).map((q) => q.datos),
    datosFactura: datosFactura?.datos ?? null,
  })
}

/**
 * Borra los datos personales del titular. Se conservan, sin su nombre ni teléfono ni dirección, los
 * servicios, montos y facturas que la ley contable obliga a guardar (plazo PENDIENTE del abogado).
 * No se puede mientras haya un servicio en marcha.
 */
export async function borrarCuenta(deps: Dependencias, actor: Actor, entrada: unknown): Promise<Resultado<{ borrada: true }>> {
  if (actor.tipo !== 'cliente') return SOLO_CLIENTE
  if ((entrada as { confirmar?: unknown } | null)?.confirmar !== true)
    return falla('DATOS_INVALIDOS', 'Confirma que quieres borrar tu cuenta.', { confirmar: 'Confirma que quieres borrar tu cuenta.' })
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const [cliente] = await tx.select().from(clientes).where(eq(clientes.id, actor.id)).for('update')
    if (!cliente) return falla('NO_ENCONTRADA', 'No encontramos tu cuenta.')
    const mias = await tx.select({ id: solicitudes.id, estado: solicitudes.estado }).from(solicitudes).where(eq(solicitudes.clienteId, actor.id))
    if (mias.some((s) => ABIERTOS.includes(s.estado)))
      return falla('ESTADO_INVALIDO', 'Tienes un servicio en marcha. Podrás borrar tu cuenta cuando termine.')
    const casas = await tx.select({ id: hogares.id }).from(hogares).where(eq(hogares.clienteId, actor.id))
    const idsCasas = casas.map((h) => h.id)
    const idsServicios = mias.map((s) => s.id)

    if (idsCasas.length) {
      await tx
        .update(hogaresPrivado)
        .set({ direccion: '', referencias: '', acceso: {} as never, lat: null, lng: null, personasDeConfianza: [] })
        .where(inArray(hogaresPrivado.hogarId, idsCasas))
      await tx.update(hogares).set({ alias: 'Casa eliminada', archivada: true, actualizadaEn: ahora }).where(inArray(hogares.id, idsCasas))
      await tx.delete(preferenciasHogar).where(inArray(preferenciasHogar.hogarId, idsCasas))
    }
    // Las notas libres que el cliente escribió para quien fue y la persona de confianza que abría.
    if (idsServicios.length)
      await tx
        .update(solicitudes)
        .set({ datos: sql`(${solicitudes.datos} - 'notas' - 'personaConfianzaId' - 'contactos')` })
        .where(inArray(solicitudes.id, idsServicios))
    if (idsServicios.length) await tx.delete(mensajes).where(inArray(mensajes.solicitudId, idsServicios))
    await tx.delete(recurrencias).where(eq(recurrencias.clienteId, actor.id))
    await tx.delete(favoritas).where(eq(favoritas.clienteId, actor.id))
    await tx.delete(datosFacturaClientes).where(eq(datosFacturaClientes.clienteId, actor.id))
    await tx.delete(avisosLeidos).where(eq(avisosLeidos.cuenta, `cliente:${actor.id}`))
    await tx.delete(codigosAcceso).where(eq(codigosAcceso.telefono, cliente.telefono))
    await tx.delete(sesiones).where(eq(sesiones.cuentaId, actor.id))
    await tx
      .update(clientes)
      .set({ nombre: 'Cuenta eliminada', telefono: `eliminada-${actor.id}`, correo: null, altaPorEquipo: null, privacidadPendiente: false })
      .where(eq(clientes.id, actor.id))
    await registrarEvento(tx, deps.generarId(), {
      en: ahora,
      actor,
      accion: 'borrar_cuenta',
      entidad: 'cliente',
      entidadId: actor.id,
      antes: null,
      despues: { borrada: true },
    })
    return ok({ borrada: true as const })
  })
}
