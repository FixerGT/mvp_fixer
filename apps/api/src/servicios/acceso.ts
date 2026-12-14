import type { AccesoVerificado, CodigoEnviado, CuentaAcceso, ErrorRepo } from '@fixer/data'
import {
  avisoCodigoAcceso,
  comprobarCodigo,
  crearCuentaSchema,
  crearPermisoAlta,
  crearSesion,
  emitirCodigo,
  nuevoHogarSchema,
  permisoAltaVigente,
  solicitarCodigoSchema,
  verificarCodigoSchema,
  type Actor,
  type Cliente,
  type CodigoAcceso,
  type CrearCuentaInput,
  type Hogar,
  type NuevoHogarInput,
  type SesionAcceso,
  type TipoCuenta,
  VERSION_TERMINOS,
} from '@fixer/domain'
import { and, eq, gt, lt, sql } from 'drizzle-orm'
import { esTelefonoDePrueba } from '../config'
import { hashCodigo, hashToken, tokenAleatorio } from '../acceso/secretos'
import { descifrarSecreto, verificarTotp } from '../acceso/totp'
import type { Ejecutor } from '../db/conexion'
import {
  clientes,
  codigosAcceso,
  hogares,
  hogaresPrivado,
  permisosAlta,
  postulaciones,
  proveedores,
  sesiones,
  usuarios,
} from '../db/esquema'
import {
  camposDeError,
  falla,
  ok,
  registrarEvento,
  type Dependencias,
  type Resultado,
} from './base'
import { clienteDeFila, filasDeHogar } from './mapeo'

/**
 * Acceso por teléfono + código en el servidor. Las reglas (vigencia, intentos, límite por hora,
 * sesión de 30 días, permiso de alta) son las de `@fixer/domain`: aquí se leen y guardan filas.
 * El dominio compara hashes en lugar de códigos: nunca ve el código en claro guardado.
 */

const HORA_MS = 60 * 60_000

/** Sesión recién abierta: el token va solo en la cookie; `sesion.token` no viaja en el cuerpo. */
export interface SesionNueva {
  token: string
  sesion: SesionAcceso
}

type CodigoConId = CodigoAcceso & { id: string }

/** Una petición de acceso a la vez por teléfono: los límites no se saltan con peticiones en paralelo. */
async function bloquearTelefono(tx: Ejecutor, telefono: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`acceso:${telefono}`}))`)
}

async function codigosDeLaUltimaHora(
  tx: Ejecutor,
  telefono: string,
  ahora: string,
): Promise<CodigoConId[]> {
  const desde = new Date(new Date(ahora).getTime() - HORA_MS).toISOString()
  const filas = await tx
    .select()
    .from(codigosAcceso)
    .where(and(eq(codigosAcceso.telefono, telefono), gt(codigosAcceso.creadoEn, desde)))
    .orderBy(codigosAcceso.creadoEn)
  return filas.map((f) => ({
    id: f.id,
    tipo: f.tipo,
    telefono: f.telefono,
    codigo: f.codigoHash,
    creadoEn: f.creadoEn,
    expiraEn: f.expiraEn,
    intentos: f.intentos,
    usado: f.usado,
  }))
}

/** Guarda lo que el dominio cambió (intentos y uso) en los códigos que ya existían. */
async function guardarCambios(tx: Ejecutor, antes: CodigoConId[], despues: CodigoAcceso[]) {
  for (const d of despues) {
    const id = (d as Partial<CodigoConId>).id
    const previo = id ? antes.find((a) => a.id === id) : undefined
    if (!id || !previo) continue
    if (previo.intentos !== d.intentos || previo.usado !== d.usado) {
      await tx
        .update(codigosAcceso)
        .set({ intentos: d.intentos, usado: d.usado })
        .where(eq(codigosAcceso.id, id))
    }
  }
}

export async function solicitarCodigo(
  deps: Dependencias,
  input: unknown,
): Promise<Resultado<CodigoEnviado>> {
  const p = solicitarCodigoSchema.safeParse(input)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Revisa el teléfono.', camposDeError(p.error))
  const { tipo, telefono } = p.data
  const ahora = deps.reloj()
  const codigo = deps.generarCodigo()

  const r = await deps.conexion.db.transaction(async (tx) => {
    await bloquearTelefono(tx, telefono)
    const lista = await codigosDeLaUltimaHora(tx, telefono, ahora)
    // Tope por teléfono, aparte del de la IP: una conexión no puede invalidar el código de otra persona.
    if (lista.filter((c) => c.tipo === tipo).length >= 8) {
      return falla(
        'DEMASIADOS_CODIGOS',
        'Ya pediste varios códigos. Espera un rato e intenta de nuevo.',
      )
    }
    // No se mira si existe la cuenta: la respuesta es la misma para cualquier teléfono válido.
    const e = emitirCodigo(lista, {
      tipo,
      telefono,
      codigo: hashCodigo(deps.config.pepper, { tipo, telefono, codigo }),
      ahora,
    })
    if (!e.ok) return e
    await guardarCambios(tx, lista, e.valor.codigos)
    const { emitido } = e.valor
    await tx.insert(codigosAcceso).values({
      id: deps.generarId(),
      tipo,
      telefono,
      codigoHash: emitido.codigo,
      creadoEn: emitido.creadoEn,
      expiraEn: emitido.expiraEn,
      intentos: 0,
      usado: false,
    })
    // El código «sale» por WhatsApp: en la bandeja de salida queda el aviso, con el código oculto.
    await deps.notificador.enviar(tx, [avisoCodigoAcceso(telefono)], {
      ahora,
      generarId: deps.generarId,
    })
    // Limpieza: lo de hace más de un día ya no sirve ni para el límite por hora.
    const ayer = new Date(new Date(ahora).getTime() - 24 * HORA_MS).toISOString()
    await tx.delete(codigosAcceso).where(lt(codigosAcceso.creadoEn, ayer))
    return ok(emitido.expiraEn)
  })
  if (!r.ok) return r

  // El aviso de la bandeja ya quedó con el código oculto. El correo, si hay llave y la cuenta
  // tiene correo, lleva el código al mandarlo. Sin llave no sale nada.
  const correo = await correoDeCuenta(deps.conexion.db, tipo, telefono)
  const enPantalla =
    deps.config.codigoEnPantalla && esTelefonoDePrueba(telefono, deps.config.telefonosPrueba)
  try {
    await deps.enviador.enviar({ tipo, telefono, codigo, expiraEn: r.valor, correo })
  } catch {
    deps.registro('[acceso] el código no salió por correo')
    if (!enPantalla) {
      return falla(
        'ERROR_SERVIDOR',
        'No pudimos enviar el código por correo. Espera un momento e intenta de nuevo.',
      )
    }
  }
  return ok({ expiraEn: r.valor, ...(enPantalla ? { codigoDemo: codigo } : {}) })
}

/** Correo ya guardado en la cuenta. No se pide uno nuevo para entrar. */
async function correoDeCuenta(
  db: Ejecutor,
  tipo: TipoCuenta,
  telefono: string,
): Promise<string | null> {
  if (tipo === 'cliente') {
    const [fila] = await db
      .select({ correo: clientes.correo })
      .from(clientes)
      .where(eq(clientes.telefono, telefono))
    return fila?.correo?.trim() || null
  }
  if (tipo === 'postulante') {
    const filas = await db
      .select({ datos: postulaciones.datos })
      .from(postulaciones)
      .where(eq(postulaciones.telefono, telefono))
    const ultima = filas
      .map((f) => f.datos)
      .sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn))[0]
    return ultima?.correo?.trim() || null
  }
  return null
}

async function cuentaActiva(
  tx: Ejecutor,
  tipo: TipoCuenta,
  telefono: string,
): Promise<CuentaAcceso | null> {
  if (tipo === 'cliente') {
    const [c] = await tx.select().from(clientes).where(eq(clientes.telefono, telefono))
    return c ? { id: c.id, nombre: c.nombre } : null
  }
  if (tipo === 'proveedor') {
    // Solo entra quien ya fue aprobado y está activo.
    const [p] = await tx
      .select()
      .from(proveedores)
      .where(and(eq(proveedores.telefono, telefono), eq(proveedores.activo, true)))
    return p ? { id: p.id, nombre: p.nombre } : null
  }
  if (tipo === 'postulante') {
    const filas = await tx
      .select({ datos: postulaciones.datos })
      .from(postulaciones)
      .where(eq(postulaciones.telefono, telefono))
    if (filas.length === 0) return null
    const ultima = filas
      .map((f) => f.datos)
      .sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn))[0]!
    // La sesión no es una cuenta: el id es el teléfono ya verificado.
    return { id: telefono, nombre: ultima.nombre }
  }
  const [u] = await tx
    .select()
    .from(usuarios)
    .where(and(eq(usuarios.telefono, telefono), eq(usuarios.activo, true)))
  return u ? { id: u.id, nombre: u.nombre, rol: u.rol } : null
}

async function abrirSesion(
  tx: Ejecutor,
  tipo: TipoCuenta,
  cuentaId: string,
  ahora: string,
): Promise<SesionNueva> {
  const token = tokenAleatorio()
  const sesion = crearSesion({ tipo, cuentaId, ahora })
  await tx.insert(sesiones).values({
    tokenHash: hashToken(token),
    tipo,
    cuentaId,
    creadaEn: sesion.creadaEn,
    expiraEn: sesion.expiraEn,
  })
  // Limpieza de sesiones vencidas de esa cuenta.
  await tx
    .delete(sesiones)
    .where(and(eq(sesiones.cuentaId, cuentaId), lt(sesiones.expiraEn, ahora)))
  return { token, sesion }
}

export async function verificarCodigo(
  deps: Dependencias,
  input: unknown,
): Promise<Resultado<{ acceso: AccesoVerificado; nueva: SesionNueva | null }>> {
  const p = verificarCodigoSchema.safeParse(input)
  if (!p.success) return falla('DATOS_INVALIDOS', 'Revisa el código.', camposDeError(p.error))
  const { tipo, telefono, codigo, totp } = p.data
  const ahora = deps.reloj()

  return deps.conexion.db.transaction(async (tx) => {
    await bloquearTelefono(tx, telefono)
    const lista = await codigosDeLaUltimaHora(tx, telefono, ahora)
    const c = comprobarCodigo(lista, {
      tipo,
      telefono,
      codigo: hashCodigo(deps.config.pepper, { tipo, telefono, codigo }),
      ahora,
    })
    // Un intento fallido cuenta aunque el resultado sea error.
    await guardarCambios(tx, lista, c.codigos)
    if (!c.resultado.ok) return c.resultado

    return resolverAcceso(deps, tx, { tipo, telefono, ahora, totp })
  })
}

/**
 * Lo que sigue a comprobar que el teléfono es de quien entra (con el código o con el reto de
 * WhatsApp): abrir la sesión, pedir el alta de una clienta nueva o decir que no hay cuenta. Es lo
 * mismo para cualquier forma de comprobarlo.
 */
export async function resolverAcceso(
  deps: Dependencias,
  tx: Ejecutor,
  d: { tipo: TipoCuenta; telefono: string; ahora: string; totp?: string | undefined },
): Promise<Resultado<{ acceso: AccesoVerificado; nueva: SesionNueva | null }>> {
  const { tipo, telefono, ahora, totp } = d
  const cuenta = await cuentaActiva(tx, tipo, telefono)
  if (cuenta && tipo === 'equipo') {
    const rechazo = await exigirTotp(deps, tx, cuenta.id, totp)
    if (rechazo) return rechazo
  }
  if (cuenta) {
    const nueva = await abrirSesion(tx, tipo, cuenta.id, ahora)
    return ok({ acceso: { resultado: 'sesion' as const, sesion: nueva.sesion, cuenta }, nueva })
  }

  if (tipo === 'cliente') {
    const token = tokenAleatorio()
    const permiso = crearPermisoAlta({ telefono, token, ahora })
    await tx.insert(permisosAlta).values({
      tokenHash: hashToken(token),
      telefono,
      creadoEn: permiso.creadoEn,
      expiraEn: permiso.expiraEn,
      usado: false,
    })
    return ok({
      acceso: {
        resultado: 'alta' as const,
        permisoAlta: token,
        telefono,
        expiraEn: permiso.expiraEn,
      },
      nueva: null,
    })
  }

  // El teléfono ya está verificado: decir que no hay cuenta aquí no revela nada a un extraño.
  return falla(
    'SIN_CUENTA',
    tipo === 'equipo'
      ? 'Ese teléfono no tiene acceso al panel. Pide a un admin que te agregue.'
      : tipo === 'postulante'
        ? 'No encontramos una postulación con este teléfono.'
        : 'Ese teléfono no tiene una cuenta de proveedor activa. Si te postulaste, te avisamos al aprobarte.',
  )
}

/**
 * Segundo paso del equipo: si la persona activó su app de autenticación, el código de 6 dígitos
 * es obligatorio. Se pide aquí, con el código del teléfono ya verificado, para no revelar a un
 * extraño que ese teléfono es del equipo.
 */
async function exigirTotp(
  deps: Dependencias,
  tx: Ejecutor,
  usuarioId: string,
  totp: string | undefined,
): Promise<{ ok: false; error: ErrorRepo } | null> {
  const [u] = await tx
    .select({
      secreto: usuarios.totpSecreto,
      activoEn: usuarios.totpActivoEn,
      ultimo: usuarios.totpUltimoPaso,
    })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
  if (!u?.activoEn || !u.secreto) return null
  const campo = { totp: 'Escribe el código de tu app de autenticación.' }
  if (!totp) return falla('DATOS_INVALIDOS', 'Falta el segundo paso.', campo)
  const paso = verificarTotp(
    descifrarSecreto(deps.config.pepper, u.secreto),
    totp,
    deps.ahoraReal(),
    u.ultimo ?? -1,
  )
  if (paso === null) {
    return falla('DATOS_INVALIDOS', 'El código de tu app no es correcto.', {
      totp: 'Ese código no es correcto o ya se usó. Espera al siguiente.',
    })
  }
  await tx.update(usuarios).set({ totpUltimoPaso: paso }).where(eq(usuarios.id, usuarioId))
  return null
}

export async function crearCuentaCliente(
  deps: Dependencias,
  input: CrearCuentaInput & { primerHogar: NuevoHogarInput },
): Promise<Resultado<{ cliente: Cliente; nueva: SesionNueva }>> {
  const p = crearCuentaSchema.safeParse(input)
  const hogarP = nuevoHogarSchema.safeParse(input?.primerHogar)
  if (!p.success || !hogarP.success) {
    return falla('DATOS_INVALIDOS', 'Revisa los datos', {
      ...(!p.success ? camposDeError(p.error) : {}),
      ...(!hogarP.success ? camposDeError(hogarP.error) : {}),
    })
  }
  const ahora = deps.reloj()
  return deps.conexion.db.transaction(async (tx) => {
    const [fila] = await tx
      .select()
      .from(permisosAlta)
      .where(eq(permisosAlta.tokenHash, hashToken(p.data.permisoAlta)))
      .for('update')
    const permiso = fila ? { ...fila, token: '' } : null
    if (!permiso || !permisoAltaVigente(permiso, ahora)) {
      return falla(
        'ALTA_VENCIDA',
        'Pasó mucho tiempo. Vuelve a escribir tu teléfono para recibir otro código.',
      )
    }
    await tx
      .update(permisosAlta)
      .set({ usado: true })
      .where(eq(permisosAlta.tokenHash, fila!.tokenHash))

    const [existente] = await tx
      .select()
      .from(clientes)
      .where(eq(clientes.telefono, permiso.telefono))
    if (existente) {
      // Alguien creó la cuenta con ese teléfono mientras tanto: se entra a la que ya existe.
      const nueva = await abrirSesion(tx, 'cliente', existente.id, ahora)
      return ok({ cliente: clienteDeFila(existente), nueva })
    }

    const clienteId = deps.generarId()
    const cliente: Cliente = {
      id: clienteId,
      nombre: p.data.nombre,
      telefono: permiso.telefono,
      correo: null,
    }
    const hogar: Hogar = {
      ...hogarP.data,
      id: deps.generarId(),
      clienteId,
      archivada: false,
      creadaEn: ahora,
      actualizadaEn: ahora,
    }
    await tx.insert(clientes).values({ ...cliente, terminosVersion: VERSION_TERMINOS, creadoEn: ahora })
    const filas = filasDeHogar(hogar)
    await tx.insert(hogares).values(filas.hogar)
    await tx.insert(hogaresPrivado).values(filas.privado)
    await registrarEvento(tx, deps.generarId(), {
      en: ahora,
      actor: { tipo: 'cliente', id: clienteId, nombre: cliente.nombre },
      accion: 'crear',
      entidad: 'hogar',
      entidadId: hogar.id,
      antes: null,
      despues: { alias: hogar.alias },
    })
    const nueva = await abrirSesion(tx, 'cliente', clienteId, ahora)
    return ok({ cliente, nueva })
  })
}

/** Sesión de quien se postuló. No es un actor: no abre solicitudes ni el panel. */
export async function postulanteDe(
  deps: Dependencias,
  token: string | undefined,
): Promise<{ telefono: string } | null> {
  if (!token || token.length > 200) return null
  const ahora = deps.reloj()
  const [s] = await deps.conexion.db
    .select()
    .from(sesiones)
    .where(and(eq(sesiones.tokenHash, hashToken(token)), gt(sesiones.expiraEn, ahora)))
  if (s?.tipo !== 'postulante') return null
  return { telefono: s.cuentaId }
}

export async function cerrarSesion(deps: Dependencias, token: string | undefined): Promise<void> {
  if (!token) return
  await deps.conexion.db.delete(sesiones).where(eq(sesiones.tokenHash, hashToken(token)))
}

/** Quién está detrás de la cookie: la sesión vigente y su cuenta activa, o null. */
export interface Quien {
  actor: Actor
  sesion: SesionAcceso
  cuenta: CuentaAcceso
}

/** ¿La persona del equipo ya activó su segundo paso? */
export async function tieneSegundoPaso(deps: Dependencias, usuarioId: string): Promise<boolean> {
  const [u] = await deps.conexion.db
    .select({ activoEn: usuarios.totpActivoEn })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
  return Boolean(u?.activoEn)
}

export async function quienEs(
  deps: Dependencias,
  token: string | undefined,
): Promise<Quien | null> {
  if (!token || token.length > 200) return null
  const ahora = deps.reloj()
  const db = deps.conexion.db
  const [s] = await db
    .select()
    .from(sesiones)
    .where(and(eq(sesiones.tokenHash, hashToken(token)), gt(sesiones.expiraEn, ahora)))
  if (!s) return null
  const sesion: SesionAcceso = {
    tipo: s.tipo,
    cuentaId: s.cuentaId,
    creadaEn: s.creadaEn,
    expiraEn: s.expiraEn,
  }
  if (s.tipo === 'cliente') {
    const [c] = await db.select().from(clientes).where(eq(clientes.id, s.cuentaId))
    if (!c) return null
    return {
      sesion,
      cuenta: { id: c.id, nombre: c.nombre },
      actor: { tipo: 'cliente', id: c.id, nombre: c.nombre },
    }
  }
  if (s.tipo === 'postulante') return null
  if (s.tipo === 'proveedor') {
    const [p] = await db.select().from(proveedores).where(eq(proveedores.id, s.cuentaId))
    // Si se desactiva a la persona, su sesión deja de servir en ese momento.
    if (!p?.activo) return null
    return {
      sesion,
      cuenta: { id: p.id, nombre: p.nombre },
      actor: { tipo: 'proveedor', id: p.id, nombre: p.nombre },
    }
  }
  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, s.cuentaId))
  if (!u?.activo) return null
  return {
    sesion,
    cuenta: { id: u.id, nombre: u.nombre, rol: u.rol },
    actor: { tipo: u.rol, id: u.id, nombre: u.nombre },
  }
}
