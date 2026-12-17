import type { ErrorRepo, FiltroSolicitudes, RangoFechas } from '@fixer/data'
import {
  accionSchema,
  aplicar,
  cotizarAlCrear,
  derivadosDeTransicion,
  hoyEnGuatemala,
  MENSAJE_SIN_COTIZACION,
  validarFechaServicio,
  avisosDeAccion,
  codigosLlegadaPara,
  crearSolicitud as crearSolicitudDominio,
  hogarVerificado,
  normalizarPedido,
  nuevaSolicitudConCatalogo,
  participaEnSolicitud,
  pendientesDeVencer,
  sinSecretos,
  vistaPara,
  vistaSeguimientoPorEnlace,
  ESTADOS,
  type Actor,
  type TurnoId,
  type CodigosLlegada,
  type Estado,
  type Solicitud,
} from '@fixer/domain'
import { and, asc, desc, eq, gte, inArray, lte, ne, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { tokenAleatorio } from '../acceso/secretos'
import type { Ejecutor } from '../db/conexion'
import { cambioDeSolicitud } from '../eventos/difusor'
import {
  clientes,
  hogares,
  hogaresPrivado,
  idempotencia,
  proveedores,
  solicitudes,
} from '../db/esquema'
import { archivoSuelto, marcarVinculados } from './archivos'
import { chatAlDia, chatsAlDia } from './chat'
import {
  bloquearPasos,
  cargarEstado,
  catalogo,
  disponibilidadesDe,
  filaDeSolicitud,
  guardarSolicitud,
  modosAlDia,
  siguienteNumero,
} from './estado'
import { borrarSiTermino } from './en-camino'
import { bc } from '@fixer/data/pasos'
import { cargarBc, guardarDerivados } from './bc'
import {
  datosInvalidos,
  esEquipo,
  falla,
  ok,
  registrarEvento,
  SIN_PERMISO,
  type Dependencias,
  type Resultado,
} from './base'
import { hogarCompleto, patron } from './hogares'

/**
 * Solicitudes. Toda transición pasa por `aplicar()` del dominio (que decide si es válida y arma el
 * evento) y se guarda junto con su evento de bitácora en una sola transacción. Lo que sale hacia
 * afuera pasa siempre por `sinSecretos()`: el código y el QR de llegada solo los entrega
 * `codigosDeLlegada` al cliente dueño.
 */

const SISTEMA: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }

export { catalogo, filaDeSolicitud, guardarSolicitud, siguienteNumero }

/**
 * Vencimiento perezoso de la ventana de 24 h: al leer, las solicitudes «Por confirmar» cuya
 * ventana pasó se confirman solas (como en el mock). Sin tareas programadas.
 */
export async function alDia(deps: Dependencias): Promise<void> {
  const ahora = deps.reloj()
  const db = deps.conexion.db
  const candidatas = await db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.estado, 'finalizada'))
  const ids = pendientesDeVencer(
    candidatas.map((c) => c.datos),
    ahora,
  ).map((s) => s.id)
  const cambiaron: Solicitud[] = []
  for (const id of ids) {
    await db.transaction(async (tx) => {
      const [f] = await tx
        .select({ datos: solicitudes.datos })
        .from(solicitudes)
        .where(eq(solicitudes.id, id))
        .for('update')
      if (!f) return
      const r = aplicar(
        f.datos,
        { tipo: 'vencer_ventana' },
        {
          actor: SISTEMA,
          ahora,
          config: deps.fixo,
          solicitudes: [],
          proveedores: [],
          servicios: await catalogo(tx),
        },
      )
      if (!r.ok) return
      await guardarSolicitud(tx, r.valor.solicitud)
      await registrarEvento(tx, deps.generarId(), r.valor.evento)
      await chatAlDia(tx, deps, r.valor.solicitud)
      cambiaron.push(r.valor.solicitud)
    })
  }
  // «Fixer elige», «Con ofertas» y limpiezas fijas.
  await modosAlDia(deps)
  // Chats que se cierran por plazo y mensajes que pasaron la retención.
  cambiaron.push(...(await chatsAlDia(deps)))
  for (const s of cambiaron) deps.difusor.publicar(cambioDeSolicitud(s))
}

export async function crearSolicitud(
  deps: Dependencias,
  actor: Actor,
  input: unknown,
): Promise<Resultado<Solicitud>> {
  const db = deps.conexion.db
  const p = nuevaSolicitudConCatalogo(input, await catalogo(db))
  if (!p.ok) return falla('DATOS_INVALIDOS', p.mensaje)
  if (actor.tipo !== 'cliente')
    return falla('SIN_PERMISO', 'Solo el cliente puede crear solicitudes.')
  const ahora = deps.reloj()

  return db.transaction(async (tx) => {
    const hogar = await hogarCompleto(tx, p.data.hogarId)
    if (!hogar || hogar.clienteId !== actor.id)
      return falla('NO_ENCONTRADA', 'No encontramos esa casa.')

    // La clave de idempotencia es por cliente: otro cliente no puede «adivinar» la solicitud ajena.
    const clave = `solicitud:${actor.id}:${p.data.idempotencyKey}`
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${clave}))`)
    const [previa] = await tx.select().from(idempotencia).where(eq(idempotencia.clave, clave))
    if (previa) {
      const [s] = await tx
        .select({ datos: solicitudes.datos })
        .from(solicitudes)
        .where(eq(solicitudes.id, previa.entidadId))
      if (s) return ok(sinSecretos(s.datos))
    }

    // Modo, favorita y precio sugerido, según lo que Edgar habilitó (igual que el mock).
    const pedido = normalizarPedido(p.data, deps.fixo)
    if (!pedido.ok) return falla('DATOS_INVALIDOS', pedido.mensaje)
    const [favorita] = pedido.valor.personaPreferidaId
      ? await tx
          .select({ id: proveedores.id })
          .from(proveedores)
          .where(and(eq(proveedores.id, pedido.valor.personaPreferidaId), eq(proveedores.activo, true)))
      : []
    const datos = { ...p.data, ...pedido.valor, personaPreferidaId: favorita?.id ?? null }

    const agenda = revisarAgenda(datos, ahora, deps.config.entorno)
    if (agenda) return agenda
    const n = await siguienteNumero(tx)
    const hogarSnapshot = {
      tipo: hogar.tipo,
      habitaciones: hogar.habitaciones,
      banos: hogar.banos,
      niveles: hogar.niveles,
      mascotas: hogar.mascotas,
      municipioId: hogar.ubicacion.municipioId,
      zona: hogar.ubicacion.zona,
    }
    const creada = crearSolicitudDominio(
      datos,
      {
        id: deps.generarId(),
        codigo: `FX-${String(n).padStart(4, '0')}`,
        token: tokenAleatorio(18),
      },
      { actor, ahora, clienteId: actor.id, hogarSnapshot, config: deps.fixo },
    )
    let { solicitud } = creada
    const { evento } = creada
    // Precio automático: el tarifario vigente cierra el precio y la solicitud nace confirmada.
    if (deps.config.precioAutomatico) {
      const col = await cargarBc(tx, ['tarifarios'])
      const t = bc.tarifarioVigenteEn(col, hoyEnGuatemala(new Date(ahora)))
      const r = cotizarAlCrear(solicitud, { patio: p.data.patio, modalidad: p.data.modalidad }, ahora, t)
      if (!r.ok) return falla('DATOS_INVALIDOS', r.mensaje, { motivo: r.motivo })
      solicitud = r.solicitud
    }
    await tx.insert(solicitudes).values(filaDeSolicitud(solicitud))
    await tx
      .insert(idempotencia)
      .values({ clave, entidad: 'solicitud', entidadId: solicitud.id, creadaEn: ahora })
    await registrarEvento(tx, deps.generarId(), evento)
    return ok(sinSecretos(solicitud))
  })
}

export async function leerSolicitud(db: Ejecutor, id: string): Promise<Solicitud | null> {
  const [f] = await db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.id, id))
  return f?.datos ?? null
}

/** La solicitud, sin secretos, si quien pregunta participa en ella. */
export async function obtenerSolicitud(
  deps: Dependencias,
  actor: Actor,
  id: string,
): Promise<Solicitud | null> {
  await alDia(deps)
  const s = await leerSolicitud(deps.conexion.db, id)
  return s && participaEnSolicitud(s, actor) ? vistaPara(sinSecretos(s), actor) : null
}

/** Enlace de seguimiento: cualquiera con el token, sin ubicaciones ni fotos. */
export async function obtenerPorToken(
  deps: Dependencias,
  token: string,
): Promise<Solicitud | null> {
  if (!token || token.length > 128) return null
  await alDia(deps)
  const [f] = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.token, token))
  return f ? vistaSeguimientoPorEnlace(sinSecretos(f.datos)) : null
}

/** Bandeja del equipo. Busca por código, nombre o teléfono del cliente, dirección o municipio. */
export async function listarSolicitudes(
  deps: Dependencias,
  actor: Actor,
  filtro: FiltroSolicitudes,
): Promise<Solicitud[]> {
  if (!esEquipo(actor)) return []
  await alDia(deps)
  const estados = (filtro.estados ?? []).filter((e): e is Estado =>
    (ESTADOS as readonly string[]).includes(e),
  )
  const texto = filtro.texto?.trim()
  const filas = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .leftJoin(clientes, eq(clientes.id, solicitudes.clienteId))
    .leftJoin(hogaresPrivado, eq(hogaresPrivado.hogarId, solicitudes.hogarId))
    .leftJoin(hogares, eq(hogares.id, solicitudes.hogarId))
    .where(
      and(
        estados.length ? inArray(solicitudes.estado, estados) : undefined,
        texto
          ? sql`concat_ws(' ', ${solicitudes.codigo}, ${clientes.nombre}, ${clientes.telefono}, ${hogaresPrivado.direccion}, ${hogares.municipioId}) ilike ${patron(texto)}`
          : undefined,
      ),
    )
    .orderBy(asc(solicitudes.creadaEn))
  return filas.map((f) => sinSecretos(f.datos))
}

export async function listarSolicitudesDeCliente(
  deps: Dependencias,
  actor: Actor,
  clienteId: string,
): Promise<Solicitud[]> {
  if (!esEquipo(actor) && !(actor.tipo === 'cliente' && actor.id === clienteId)) return []
  await alDia(deps)
  const filas = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(eq(solicitudes.clienteId, clienteId))
    .orderBy(desc(solicitudes.creadaEn))
  return filas.map((f) => sinSecretos(f.datos))
}

export async function listarServiciosDeProveedor(
  deps: Dependencias,
  actor: Actor,
  proveedorId: string,
  rango: RangoFechas,
): Promise<Solicitud[]> {
  if (!esEquipo(actor) && !(actor.tipo === 'proveedor' && actor.id === proveedorId)) return []
  await alDia(deps)
  const filas = await deps.conexion.db
    .select({ datos: solicitudes.datos })
    .from(solicitudes)
    .where(
      and(
        or(eq(solicitudes.proveedorId, proveedorId), sql`${solicitudes.datos}->>'segundaPersonaId' = ${proveedorId}`),
        gte(solicitudes.fecha, rango.desde),
        lte(solicitudes.fecha, rango.hasta),
        ne(solicitudes.estado, 'cancelada'),
      ),
    )
    .orderBy(asc(solicitudes.fecha))
  return filas.map((f) => vistaPara(sinSecretos(f.datos), actor))
}

export async function obtenerServicioParaProveedor(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
  proveedorId: string,
): Promise<Solicitud | null> {
  if (!esEquipo(actor) && !(actor.tipo === 'proveedor' && actor.id === proveedorId)) return null
  const s = await obtenerSolicitud(deps, actor, solicitudId)
  return s && (s.proveedorId === proveedorId || s.segundaPersonaId === proveedorId) ? s : null
}

type AccionValidada = z.output<typeof accionSchema>

/**
 * Las fotos y el comprobante llegan como referencia a un archivo ya subido. Se revisa que sea
 * del propósito, del servicio y de quien lo subió, y se toman el tipo y el tamaño reales. La
 * miniatura nunca se guarda: al leer, se pone un enlace que vence.
 */
/**
 * Fecha y turno de un pedido nuevo, siempre en el servidor (también para servicios que no son
 * paquete): fecha real, desde mañana, dentro del plazo y el domingo con 48 h de aviso.
 */
export function revisarAgenda(
  e: { fecha: string; turno: TurnoId },
  ahora: string,
  entorno: string,
): { ok: false; error: ErrorRepo } | null {
  if (entorno === 'desarrollo') return null
  const f = validarFechaServicio({ ...e, ahora })
  if (f.ok) return null
  const mensaje = MENSAJE_SIN_COTIZACION[f.motivo]
  return falla('DATOS_INVALIDOS', mensaje, { fecha: mensaje })
}

/** Acciones que reservan a una persona en una fecha y turno. */
const ACCIONES_QUE_AGENDAN: ReadonlySet<string> = new Set([
  'asignar',
  'ofrecer_servicio',
  'aceptar_servicio',
  'reprogramar',
  'elegir_oferta',
  'vencer_ofrecimiento',
])

async function conArchivos(
  tx: Ejecutor,
  accion: AccionValidada,
  s: Solicitud,
  actor: Actor,
  entorno: string,
): Promise<Resultado<{ accion: AccionValidada; archivoIds: string[] }>> {
  if (accion.tipo === 'registrar_llegada' || accion.tipo === 'subir_foto') {
    const { foto } = accion
    if (!foto.archivoId) {
      const mensaje = 'No pudimos guardar la foto. Tómala otra vez.'
      return falla('DATOS_INVALIDOS', mensaje, { foto: mensaje })
    }
    const f = await archivoSuelto(tx, foto.archivoId, {
      proposito: 'foto_servicio',
      solicitudId: s.id,
      actor,
    })
    if (!f.ok) return f
    const tipoMime = f.valor.tipoMime === 'image/webp' ? 'image/webp' : 'image/jpeg'
    return ok({
      accion: { ...accion, foto: { ...foto, tipoMime, miniatura: '' } },
      archivoIds: [foto.archivoId],
    })
  }
  // Fotos de un repaso o de un daño: ids de archivos que el propio cliente subió para este servicio.
  if (accion.tipo === 'solicitar_repaso' || accion.tipo === 'reportar_dano') {
    const ids = [...new Set(accion.fotos)]
    if (ids.length !== accion.fotos.length) return falla('DATOS_INVALIDOS', 'Hay una foto repetida.', { fotos: 'Hay una foto repetida.' })
    for (const id of ids) {
      const f = await archivoSuelto(tx, id, { proposito: 'foto_servicio', solicitudId: s.id, actor })
      if (!f.ok) return f
    }
    return ok({ accion, archivoIds: ids })
  }
  if (accion.tipo === 'subir_comprobante' && entorno !== 'desarrollo') {
    // Fixer solo cobra con tarjeta por enlace. El comprobante sigue solo para solicitudes anteriores
    // que ya lo tenían (el equipo puede pedirlo de nuevo si se rechazó), y siempre con archivo real.
    if (!(s.comprobantes?.length ?? 0))
      return falla('ESTADO_INVALIDO', 'Fixer solo recibe pagos con tarjeta, por el enlace que te enviamos.')
    if (!accion.archivo.archivoId)
      return falla('DATOS_INVALIDOS', 'Sube la foto del comprobante.', { archivo: 'Sube la foto del comprobante.' })
  }
  if (accion.tipo === 'subir_comprobante' && accion.archivo.archivoId) {
    const { archivo } = accion
    const f = await archivoSuelto(tx, archivo.archivoId!, {
      proposito: 'comprobante',
      solicitudId: s.id,
      actor,
    })
    if (!f.ok) return f
    return ok({
      accion: {
        ...accion,
        archivo: {
          ...archivo,
          tipoMime: f.valor.tipoMime as typeof archivo.tipoMime,
          tamanoBytes: f.valor.tamanoBytes,
        },
      },
      archivoIds: [archivo.archivoId!],
    })
  }
  return ok({ accion, archivoIds: [] })
}

/**
 * Ejecuta una acción de la máquina de estados con `aplicar()` y guarda, en una sola transacción,
 * la solicitud, su evento, los archivos que usa, el chat al día, el «en camino» y los avisos.
 */
export async function ejecutar(
  deps: Dependencias,
  actor: Actor,
  id: string,
  accionInput: unknown,
): Promise<Resultado<Solicitud>> {
  const p = accionSchema.safeParse(accionInput)
  if (!p.success) return datosInvalidos(p.error, 'Revisa los datos')
  // `vencer_ventana` es del sistema: nadie la pide desde afuera.
  if (p.data.tipo === 'vencer_ventana') return SIN_PERMISO
  const ahora = deps.reloj()

  const r = await deps.conexion.db.transaction(async (tx) => {
    // Quien agenda a una persona toma antes el mismo candado que los pasos del dominio (siempre en
    // este orden: candado y luego fila). Así dos solicitudes no la reservan a la vez para el mismo turno.
    if (ACCIONES_QUE_AGENDAN.has(p.data.tipo)) await bloquearPasos(tx)
    const [f] = await tx
      .select({ datos: solicitudes.datos })
      .from(solicitudes)
      .where(eq(solicitudes.id, id))
      .for('update')
    if (!f) return falla('NO_ENCONTRADA', 'No encontramos la solicitud.')
    const s = f.datos
    // `puede()` revisa el rol; esto revisa que sea su solicitud (cliente dueño, persona asignada o equipo).
    if (!participaEnSolicitud(s, actor))
      return falla('NO_ENCONTRADA', 'No encontramos la solicitud.')

    const conArch = await conArchivos(tx, p.data, s, actor, deps.config.entorno)
    if (!conArch.ok) return conArch
    const { accion, archivoIds } = conArch.valor

    const hogar = await hogarCompleto(tx, s.hogarId)
    // Todo el estado que las reglas consultan: choques en la fecha vieja y en la nueva
    // (`reprogramar`), reputación y disponibilidad (a quién se ofrece), servicios y casas.
    const estado = await cargarEstado(tx)
    const listaProveedores = estado.proveedores
    // Créditos del cliente: se bloquean si se van a gastar, para no usarlos dos veces.
    const colCreditos = await cargarBc(tx, ['creditos'], { clienteId: s.clienteId, bloquear: accion.tipo === 'aplicar_credito' })
    const r = aplicar(s, accion, {
      actor,
      ahora,
      config: deps.fixo,
      solicitudes: estado.solicitudes,
      proveedores: listaProveedores,
      servicios: estado.servicios,
      hogarCoordenadas: hogar?.privado.coordenadas ?? null,
      hogarVerificado: hogarVerificado(hogar),
      reputaciones: estado.reputaciones,
      disponibilidades: disponibilidadesDe(estado, ahora),
      creditos: colCreditos.creditos,
    })
    if (!r.ok) {
      // Algunos rechazos se guardan igual (p. ej. un código incorrecto suma un intento).
      const { persistir, ...error } = r.error
      if (persistir) {
        await guardarSolicitud(tx, persistir.solicitud)
        await registrarEvento(tx, deps.generarId(), persistir.evento)
        return { ok: false as const, error, cambio: { antes: s, despues: persistir.solicitud } }
      }
      return { ok: false as const, error }
    }
    const nueva = r.valor.solicitud
    await guardarSolicitud(tx, nueva)
    await registrarEvento(tx, deps.generarId(), r.valor.evento)
    await marcarVinculados(tx, archivoIds, ahora)
    // Lo que la transición crea fuera de la solicitud: crédito de cancelación, saldo gastado y factura.
    {
      const col = await cargarBc(tx, ['datosFactura', 'facturas', 'tarifarios'], { clienteId: nueva.clienteId, solicitudId: nueva.id })
      const der = derivadosDeTransicion(s, nueva, r.valor.evento, {
        ahora,
        generarId: deps.generarId,
        datosFactura: col.datosFactura[nueva.clienteId] ?? null,
        yaTieneFactura: col.facturas.some((f) => f.solicitudId === nueva.id && f.estado !== 'anulada'),
        tarifario: bc.tarifarioVigenteEn(col, nueva.fecha),
      })
      await guardarDerivados(tx, nueva.clienteId, der, ahora)
    }
    await chatAlDia(tx, deps, nueva)
    await borrarSiTermino(tx, nueva)
    const personal = nueva.proveedorId
      ? (listaProveedores.find((x) => x.id === nueva.proveedorId)?.nombre ?? null)
      : null
    await deps.notificador.enviar(tx, avisosDeAccion(accion.tipo, s, nueva, personal), {
      ahora,
      generarId: deps.generarId,
    })
    return { ok: true as const, valor: vistaPara(sinSecretos(nueva), actor), cambio: { antes: s, despues: nueva } }
  })

  if ('cambio' in r && r.cambio) {
    deps.difusor.publicar(cambioDeSolicitud(r.cambio.despues, 'solicitud', r.cambio.antes))
  }
  return r.ok ? ok(r.valor) : { ok: false, error: r.error }
}

/** Código de 4 dígitos y QR: solo al cliente dueño, el día del servicio (regla del dominio). */
export async function codigosDeLlegada(
  deps: Dependencias,
  actor: Actor,
  solicitudId: string,
): Promise<CodigosLlegada | null> {
  const s = await leerSolicitud(deps.conexion.db, solicitudId)
  return s ? codigosLlegadaPara(s, actor, deps.reloj()) : null
}
