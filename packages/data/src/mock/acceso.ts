import {
  REGLAS_ACCESO,
  comprobarCodigo,
  crearCuentaSchema,
  crearPermisoAlta,
  crearSesion,
  emitirCodigo,
  nuevoHogarSchema,
  permisoAltaVigente,
  sesionVigente,
  estadoPropioDe,
  solicitarCodigoSchema,
  verificarCodigoSchema,
  type Cliente,
  type CrearCuentaInput,
  type EventoBitacora,
  type EventoNuevo,
  type Hogar,
  type NuevoHogarInput,
  type EstadoPostulacionPropio,
  type SesionAcceso,
  type SolicitarCodigoInput,
  type TipoCuenta,
  type VerificarCodigoInput,
} from '@fixer/domain'
import type { ZodError } from 'zod'
import type { AccesoVerificado, CodigoEnviado, CuentaAcceso, ResultadoRepo } from '../repositorio'
import type { EstadoDemo } from './mock-repository'

/**
 * Acceso por teléfono + código en el mock. Las reglas vienen de `@fixer/domain`
 * (`emitirCodigo`, `comprobarCodigo`, `crearSesion`); aquí solo se lee y escribe el estado.
 * Cada función devuelve el estado nuevo (o `null` si no hay nada que guardar) y el resultado.
 */
export interface DependenciasAcceso {
  ahora: () => string
  generarId: () => string
  generarCodigo: () => string
  generarToken: () => string
  evento: (e: EventoNuevo) => EventoBitacora
}

type Paso<T> = { estado: EstadoDemo | null; resultado: ResultadoRepo<T> }

function camposDeError(e: ZodError): Record<string, string> {
  const campos: Record<string, string> = {}
  for (const i of e.issues) {
    const k = i.path.join('.') || '_'
    campos[k] ??= i.message
  }
  return campos
}

export function codigoAleatorio(digitos: number = REGLAS_ACCESO.digitosCodigo): string {
  const n = new Uint32Array(1)
  crypto.getRandomValues(n)
  return String(n[0]! % 10 ** digitos).padStart(digitos, '0')
}

function cuentaActiva(e: EstadoDemo, tipo: TipoCuenta, telefono: string): CuentaAcceso | null {
  if (tipo === 'cliente') {
    const c = (e.clientes ?? []).find((x) => x.telefono === telefono)
    return c ? { id: c.id, nombre: c.nombre } : null
  }
  if (tipo === 'proveedor') {
    // Solo entra quien ya fue aprobado y está activo.
    const p = e.proveedores.find((x) => x.telefono === telefono && x.activo)
    return p ? { id: p.id, nombre: p.nombre } : null
  }
  if (tipo === 'postulante') {
    const propias = (e.postulaciones ?? []).filter((p) => p.telefono === telefono)
    if (propias.length === 0) return null
    const ultima = [...propias].sort((a, b) => b.actualizadaEn.localeCompare(a.actualizadaEn))[0]!
    return { id: telefono, nombre: ultima.nombre }
  }
  const u = e.usuarios.find((x) => x.telefono === telefono && x.activo)
  return u ? { id: u.id, nombre: u.nombre, rol: u.rol } : null
}

export function solicitarCodigo(
  e: EstadoDemo,
  input: SolicitarCodigoInput,
  deps: DependenciasAcceso,
): Paso<CodigoEnviado> {
  const p = solicitarCodigoSchema.safeParse(input)
  if (!p.success) {
    return {
      estado: null,
      resultado: {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa el teléfono.', campos: camposDeError(p.error) },
      },
    }
  }
  // No se mira si existe la cuenta: la respuesta es la misma para cualquier teléfono válido.
  const r = emitirCodigo(e.codigosAcceso ?? [], {
    tipo: p.data.tipo,
    telefono: p.data.telefono,
    codigo: deps.generarCodigo(),
    ahora: deps.ahora(),
  })
  if (!r.ok) return { estado: null, resultado: r }
  return {
    estado: { ...e, codigosAcceso: r.valor.codigos },
    resultado: { ok: true, valor: { expiraEn: r.valor.emitido.expiraEn, codigoDemo: r.valor.emitido.codigo } },
  }
}

export function verificarCodigo(
  e: EstadoDemo,
  input: VerificarCodigoInput,
  deps: DependenciasAcceso,
): Paso<AccesoVerificado> {
  const p = verificarCodigoSchema.safeParse(input)
  if (!p.success) {
    return {
      estado: null,
      resultado: {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa el código.', campos: camposDeError(p.error) },
      },
    }
  }
  const { tipo, telefono, codigo } = p.data
  const ahora = deps.ahora()
  const c = comprobarCodigo(e.codigosAcceso ?? [], { tipo, telefono, codigo, ahora })
  const conCodigos: EstadoDemo = { ...e, codigosAcceso: c.codigos }
  if (!c.resultado.ok) return { estado: conCodigos, resultado: c.resultado }

  const cuenta = cuentaActiva(e, tipo, telefono)
  if (cuenta) {
    const sesion = crearSesion({ tipo, cuentaId: cuenta.id, ahora, token: deps.generarToken() })
    return {
      estado: { ...conCodigos, sesiones: [...vigentes(e.sesiones, ahora), sesion] },
      resultado: { ok: true, valor: { resultado: 'sesion', sesion, cuenta } },
    }
  }

  if (tipo === 'cliente') {
    const permiso = crearPermisoAlta({ telefono, token: deps.generarToken(), ahora })
    return {
      estado: {
        ...conCodigos,
        permisosAlta: [...(e.permisosAlta ?? []).filter((x) => permisoAltaVigente(x, ahora)), permiso],
      },
      resultado: {
        ok: true,
        valor: { resultado: 'alta', permisoAlta: permiso.token, telefono, expiraEn: permiso.expiraEn },
      },
    }
  }

  // El teléfono ya está verificado: decir que no hay cuenta aquí no revela nada a un extraño.
  return {
    estado: conCodigos,
    resultado: {
      ok: false,
      error: {
        codigo: 'SIN_CUENTA',
        mensaje:
          tipo === 'equipo'
            ? 'Ese teléfono no tiene acceso al panel. Pide a un admin que te agregue.'
            : tipo === 'postulante'
              ? 'No encontramos una postulación con este teléfono.'
              : 'Ese teléfono no tiene una cuenta de proveedor activa. Si te postulaste, te avisamos al aprobarte.',
      },
    },
  }
}

export function crearCuentaCliente(
  e: EstadoDemo,
  input: CrearCuentaInput & { primerHogar: NuevoHogarInput },
  deps: DependenciasAcceso,
): Paso<{ cliente: Cliente; sesion: SesionAcceso }> {
  const p = crearCuentaSchema.safeParse(input)
  const hogarP = nuevoHogarSchema.safeParse(input.primerHogar)
  if (!p.success || !hogarP.success) {
    return {
      estado: null,
      resultado: {
        ok: false,
        error: {
          codigo: 'DATOS_INVALIDOS',
          mensaje: 'Revisa los datos',
          campos: {
            ...(!p.success ? camposDeError(p.error) : {}),
            ...(!hogarP.success ? camposDeError(hogarP.error) : {}),
          },
        },
      },
    }
  }
  const ahora = deps.ahora()
  const permiso = (e.permisosAlta ?? []).find((x) => x.token === p.data.permisoAlta)
  if (!permiso || !permisoAltaVigente(permiso, ahora)) {
    return {
      estado: null,
      resultado: {
        ok: false,
        error: { codigo: 'ALTA_VENCIDA', mensaje: 'Pasó mucho tiempo. Vuelve a escribir tu teléfono para recibir otro código.' },
      },
    }
  }
  const clientes = e.clientes ?? []
  const permisosAlta = (e.permisosAlta ?? []).map((x) => (x === permiso ? { ...x, usado: true } : x))
  const existente = clientes.find((c) => c.telefono === permiso.telefono)
  if (existente) {
    // Alguien creó la cuenta con ese teléfono mientras tanto: se entra a la que ya existe.
    const sesion = crearSesion({ tipo: 'cliente', cuentaId: existente.id, ahora, token: deps.generarToken() })
    return {
      estado: { ...e, permisosAlta, sesiones: [...vigentes(e.sesiones, ahora), sesion] },
      resultado: { ok: true, valor: { cliente: existente, sesion } },
    }
  }

  const clienteId = deps.generarId()
  const cliente: Cliente = { id: clienteId, nombre: p.data.nombre, telefono: permiso.telefono, correo: null }
  const hogar: Hogar = {
    ...hogarP.data,
    id: deps.generarId(),
    clienteId,
    archivada: false,
    creadaEn: ahora,
    actualizadaEn: ahora,
  }
  const sesion = crearSesion({ tipo: 'cliente', cuentaId: clienteId, ahora, token: deps.generarToken() })
  return {
    estado: {
      ...e,
      clientes: [...clientes, cliente],
      hogares: [...(e.hogares ?? []), hogar],
      permisosAlta,
      sesiones: [...vigentes(e.sesiones, ahora), sesion],
      bitacora: [
        ...e.bitacora,
        deps.evento({
          en: ahora,
          actor: { tipo: 'cliente', id: clienteId, nombre: cliente.nombre },
          accion: 'crear',
          entidad: 'hogar',
          entidadId: hogar.id,
          antes: null,
          despues: { alias: hogar.alias },
        }),
      ],
    },
    resultado: { ok: true, valor: { cliente, sesion } },
  }
}

export function cerrarSesion(e: EstadoDemo, token: string | undefined): EstadoDemo | null {
  if (!token) return null
  const sesiones = e.sesiones ?? []
  if (!sesiones.some((s) => s.token === token)) return null
  return { ...e, sesiones: sesiones.filter((s) => s.token !== token) }
}

/** Sesión vigente con ese token (para pruebas y, en la fase 3, para el servidor). */
/** Cómo va la postulación de la sesión. El teléfono sale de la sesión, no de un argumento. */
export function estadoPostulacionPropia(
  e: EstadoDemo,
  token: string | undefined,
  ahora: string,
): ResultadoRepo<EstadoPostulacionPropio> {
  const sesion = token ? sesionPorToken(e, token, ahora) : null
  if (!sesion) {
    return { ok: false, error: { codigo: 'SIN_SESION', mensaje: 'Vuelve a entrar con tu código.' } }
  }
  if (sesion.tipo !== 'postulante') {
    return {
      ok: false,
      error: { codigo: 'SIN_PERMISO', mensaje: 'Esta entrada es solo para ver cómo va tu postulación.' },
    }
  }
  const propias = (e.postulaciones ?? []).filter((p) => p.telefono === sesion.cuentaId)
  if (propias.length === 0) {
    return {
      ok: false,
      error: { codigo: 'NO_ENCONTRADA', mensaje: 'No encontramos una postulación con este teléfono.' },
    }
  }
  return { ok: true, valor: estadoPropioDe(propias) }
}

export function sesionPorToken(e: EstadoDemo, token: string, ahora: string): SesionAcceso | null {
  return (e.sesiones ?? []).find((s) => s.token === token && sesionVigente(s, ahora)) ?? null
}

function vigentes(sesiones: SesionAcceso[] | undefined, ahora: string): SesionAcceso[] {
  return (sesiones ?? []).filter((s) => sesionVigente(s, ahora))
}

/**
 * Estados guardados antes del acceso por código: el equipo no tenía teléfono.
 * Se completa desde la semilla por id para que nadie quede fuera del panel.
 */
export function completarTelefonosEquipo(e: EstadoDemo, semilla: () => EstadoDemo): EstadoDemo {
  if (e.usuarios.every((u) => typeof u.telefono === 'string' && u.telefono)) return e
  const base = semilla().usuarios
  return {
    ...e,
    usuarios: e.usuarios.map((u) =>
      u.telefono ? u : { ...u, telefono: base.find((b) => b.id === u.id)?.telefono ?? '' },
    ),
  }
}
