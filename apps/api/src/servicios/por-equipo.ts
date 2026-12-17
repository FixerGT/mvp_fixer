import {
  clientePorEquipoSchema,
  completarCuenta,
  crearClientePorEquipo as crearClienteDominio,
  crearSolicitudPorTelefono,
  nuevaSolicitudPorEquipoConCatalogo,
  puedeActuarPorCliente,
  sinSecretos,
  snapshotDeHogar,
  type Actor,
  type Cliente,
  type Solicitud,
  VERSION_TERMINOS,
} from '@fixer/domain'
import { eq, sql } from 'drizzle-orm'
import { tokenAleatorio } from '../acceso/secretos'
import { clientes, idempotencia, solicitudes } from '../db/esquema'
import { cambioDeSolicitud } from '../eventos/difusor'
import { falla, ok, registrarEvento, type Dependencias, type Resultado } from './base'
import { hogarCompleto } from './hogares'
import { clienteDeFila } from './mapeo'
import { catalogo, filaDeSolicitud, revisarAgenda, siguienteNumero } from './solicitudes'

/**
 * El equipo pide a nombre de un cliente que llamó: abre su cuenta (sin código: el teléfono lo
 * dicta el cliente), pide el servicio por él, y el cliente acepta el aviso de privacidad la
 * primera vez que entra. Las reglas son del dominio (`crearClientePorEquipo`,
 * `crearSolicitudPorTelefono`, `completarCuenta`).
 */

export async function crearClientePorEquipo(
  deps: Dependencias,
  actor: Actor,
  entrada: unknown,
): Promise<Resultado<Cliente>> {
  const ahora = deps.reloj()
  const telefono = clientePorEquipoSchema.safeParse(entrada).data?.telefono ?? null
  return deps.conexion.db.transaction(async (tx) => {
    if (telefono)
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tel:${telefono}`}))`)
    // Para la regla «ese teléfono ya tiene cuenta» basta con el cliente de ese teléfono.
    const mismos = telefono
      ? (await tx.select().from(clientes).where(eq(clientes.telefono, telefono))).map(clienteDeFila)
      : []
    const r = crearClienteDominio(entrada as Parameters<typeof crearClienteDominio>[0], {
      actor,
      ahora,
      id: deps.generarId(),
      clientes: mismos,
    })
    if (!r.ok) return { ok: false as const, error: r.error }
    const { cliente, evento } = r.valor
    await tx.insert(clientes).values({
      id: cliente.id,
      nombre: cliente.nombre,
      telefono: cliente.telefono,
      correo: cliente.correo,
      altaPorEquipo: cliente.altaPorEquipo ?? null,
      privacidadAceptadaEn: null,
      privacidadPendiente: true,
      creadoEn: ahora,
    })
    await registrarEvento(tx, deps.generarId(), evento)
    return ok(cliente)
  })
}

export async function crearSolicitudPorEquipo(
  deps: Dependencias,
  actor: Actor,
  entrada: unknown,
): Promise<Resultado<Solicitud>> {
  const db = deps.conexion.db
  const p = nuevaSolicitudPorEquipoConCatalogo(entrada, await catalogo(db))
  if (!p.ok) return falla('DATOS_INVALIDOS', p.mensaje)
  // Antes de tomar un número del código (la secuencia no vuelve atrás).
  if (!puedeActuarPorCliente(actor))
    return falla('SIN_PERMISO', 'Solo el equipo puede pedir a nombre de un cliente.')
  const ahora = deps.reloj()

  const r = await db.transaction(async (tx) => {
    const [cliente] = await tx.select().from(clientes).where(eq(clientes.id, p.data.clienteId))
    if (!cliente) return falla('NO_ENCONTRADA', 'No encontramos al cliente.')
    const hogar = await hogarCompleto(tx, p.data.hogarId)
    if (!hogar || hogar.clienteId !== cliente.id || hogar.archivada)
      return falla('NO_ENCONTRADA', 'No encontramos esa casa.')

    const clave = `solicitud-equipo:${cliente.id}:${p.data.idempotencyKey}`
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${clave}))`)
    const [previa] = await tx.select().from(idempotencia).where(eq(idempotencia.clave, clave))
    if (previa) {
      const [s] = await tx
        .select({ datos: solicitudes.datos })
        .from(solicitudes)
        .where(eq(solicitudes.id, previa.entidadId))
      if (s) return ok(sinSecretos(s.datos))
    }

    const agenda = revisarAgenda(p.data, ahora, deps.config.entorno)
    if (agenda) return agenda
    const n = await siguienteNumero(tx)
    const creada = crearSolicitudPorTelefono(
      p.data,
      {
        id: deps.generarId(),
        codigo: `FX-${String(n).padStart(4, '0')}`,
        token: tokenAleatorio(18),
      },
      { actor, ahora, hogarSnapshot: snapshotDeHogar(hogar) },
    )
    if (!creada.ok) return { ok: false as const, error: creada.error }
    const { solicitud, evento } = creada.valor
    await tx.insert(solicitudes).values(filaDeSolicitud(solicitud))
    await tx
      .insert(idempotencia)
      .values({ clave, entidad: 'solicitud', entidadId: solicitud.id, creadaEn: ahora })
    await registrarEvento(tx, deps.generarId(), evento)
    return ok(sinSecretos(solicitud))
  })
  if (r.ok) deps.difusor.publicar(cambioDeSolicitud(r.valor))
  return r
}

export async function completarCuentaCliente(
  deps: Dependencias,
  actor: Actor,
  clienteId: string,
  entrada: unknown,
): Promise<Resultado<Cliente>> {
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const [fila] = await tx.select().from(clientes).where(eq(clientes.id, clienteId)).for('update')
    if (!fila) return falla('NO_ENCONTRADA', 'No encontramos tu cuenta.')
    const r = completarCuenta(
      clienteDeFila(fila),
      entrada as Parameters<typeof completarCuenta>[1],
      { actor, ahora },
    )
    if (!r.ok) return { ok: false as const, error: r.error }
    const { cliente, evento } = r.valor
    if (!evento) return ok(cliente)
    await tx
      .update(clientes)
      .set({
        nombre: cliente.nombre,
        privacidadAceptadaEn: cliente.privacidadAceptadaEn ?? ahora,
        privacidadPendiente: false,
        terminosVersion: VERSION_TERMINOS,
      })
      .where(eq(clientes.id, clienteId))
    await registrarEvento(tx, deps.generarId(), evento)
    return ok(cliente)
  })
}
