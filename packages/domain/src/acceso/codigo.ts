/**
 * Acceso por teléfono + código de un solo uso. Un solo mecanismo para las tres cuentas:
 * cliente (`/ingresar`), proveedor (`/proveedor/entrar`) y equipo (`/equipo/entrar`).
 *
 * Aquí viven las reglas (vigencia, intentos, límite por hora, sesión). El repositorio solo
 * guarda y lee; la web solo muestra. Sin contraseñas ni PIN.
 *
 * Fase 3 (servidor real):
 *  - el código nunca se guarda en claro: solo su hash (HMAC con un secreto del servidor) y se
 *    compara en tiempo constante;
 *  - la sesión viaja en una cookie httpOnly, Secure y SameSite=Lax; la web no ve el token;
 *  - los límites de intentos y de códigos por hora se aplican en el servidor con estas mismas
 *    funciones.
 */

export const REGLAS_ACCESO = {
  digitosCodigo: 6,
  minutosValidezCodigo: 10,
  intentosMaximosCodigo: 5,
  /** Códigos que se pueden pedir por teléfono en una hora, sumando las tres entradas (contra abuso). */
  codigosPorHora: 3,
  diasSesion: 30,
  /** Tiempo para terminar el alta de un cliente nuevo después de verificar su teléfono. */
  minutosAlta: 30,
} as const

export const TIPOS_CUENTA = ['cliente', 'proveedor', 'equipo'] as const
export type TipoCuenta = (typeof TIPOS_CUENTA)[number]

/** Código de acceso de un solo uso. */
export interface CodigoAcceso {
  tipo: TipoCuenta
  telefono: string
  /** Mock: el código en claro. Fase 3: solo el hash; el código en claro sale una vez por WhatsApp o SMS. */
  codigo: string
  creadoEn: string
  expiraEn: string
  intentos: number
  usado: boolean
}

/** Sesión abierta tras verificar el código. Dura `REGLAS_ACCESO.diasSesion`. */
export interface SesionAcceso {
  tipo: TipoCuenta
  /** Id del cliente, proveedor o usuario interno. El rol del equipo sale de esa cuenta. */
  cuentaId: string
  creadaEn: string
  expiraEn: string
  /**
   * Mock: identificador con el que se cierra la sesión.
   * Fase 3: viaja solo en la cookie httpOnly y aquí llega `undefined`.
   */
  token?: string
}

/**
 * Permiso de un solo uso para crear la cuenta de un cliente cuyo teléfono ya se verificó
 * pero todavía no tiene cuenta. Fase 3: se guarda como hash, igual que el código.
 */
export interface PermisoAlta {
  token: string
  telefono: string
  creadoEn: string
  expiraEn: string
  usado: boolean
}

export type CodigoErrorAcceso =
  | 'DEMASIADOS_CODIGOS'
  | 'CODIGO_VENCIDO'
  | 'CODIGO_NO_COINCIDE'
  | 'INTENTOS_AGOTADOS'
  | 'SIN_CUENTA'
  | 'ALTA_VENCIDA'

export interface ErrorAcceso {
  codigo: CodigoErrorAcceso
  mensaje: string
}

const MINUTO = 60_000
const HORA = 60 * MINUTO

function sumarMinutos(iso: string, minutos: number): string {
  return new Date(new Date(iso).getTime() + minutos * MINUTO).toISOString()
}

function haceMenosDeUnaHora(creadoEn: string, ahora: string): boolean {
  return new Date(ahora).getTime() - new Date(creadoEn).getTime() < HORA
}

/** Códigos pedidos para ese teléfono en la última hora, sin importar la entrada. */
export function codigosEnLaUltimaHora(
  codigos: readonly CodigoAcceso[],
  telefono: string,
  ahora: string,
): number {
  return codigos.filter((c) => c.telefono === telefono && haceMenosDeUnaHora(c.creadoEn, ahora)).length
}

export type ResultadoAcceso<T> = { ok: true; valor: T } | { ok: false; error: ErrorAcceso }

/**
 * Emite un código nuevo. Se responde igual exista o no la cuenta: esta función no la mira.
 * Los códigos anteriores del mismo teléfono y entrada dejan de servir.
 */
export function emitirCodigo(
  codigos: readonly CodigoAcceso[],
  datos: { tipo: TipoCuenta; telefono: string; codigo: string; ahora: string },
): ResultadoAcceso<{ codigos: CodigoAcceso[]; emitido: CodigoAcceso }> {
  const { tipo, telefono, codigo, ahora } = datos
  if (codigosEnLaUltimaHora(codigos, telefono, ahora) >= REGLAS_ACCESO.codigosPorHora) {
    return {
      ok: false,
      error: {
        codigo: 'DEMASIADOS_CODIGOS',
        mensaje: `Ya pediste ${REGLAS_ACCESO.codigosPorHora} códigos en la última hora. Espera un rato y vuelve a intentarlo.`,
      },
    }
  }
  const emitido: CodigoAcceso = {
    tipo,
    telefono,
    codigo,
    creadoEn: ahora,
    expiraEn: sumarMinutos(ahora, REGLAS_ACCESO.minutosValidezCodigo),
    intentos: 0,
    usado: false,
  }
  const vigentes = codigos
    // Solo hace falta recordar la última hora (para el límite).
    .filter((c) => haceMenosDeUnaHora(c.creadoEn, ahora))
    .map((c) => (c.telefono === telefono && c.tipo === tipo && !c.usado ? { ...c, usado: true } : c))
  return { ok: true, valor: { codigos: [...vigentes, emitido], emitido } }
}

/**
 * Comprueba un código. Siempre devuelve la lista actualizada (intentos y uso) para guardarla,
 * también cuando falla: así un intento fallido cuenta aunque el resultado sea error.
 */
export function comprobarCodigo(
  codigos: readonly CodigoAcceso[],
  datos: { tipo: TipoCuenta; telefono: string; codigo: string; ahora: string },
): { codigos: CodigoAcceso[]; resultado: ResultadoAcceso<CodigoAcceso> } {
  const { tipo, telefono, codigo, ahora } = datos
  const vigente = codigos
    .filter((c) => c.tipo === tipo && c.telefono === telefono && !c.usado && c.expiraEn > ahora)
    .at(-1)
  if (!vigente) {
    return {
      codigos: [...codigos],
      resultado: {
        ok: false,
        error: { codigo: 'CODIGO_VENCIDO', mensaje: 'El código venció o ya se usó. Pide uno nuevo.' },
      },
    }
  }

  if (vigente.codigo !== codigo) {
    const intentos = vigente.intentos + 1
    const agotado = intentos >= REGLAS_ACCESO.intentosMaximosCodigo
    const quedan = REGLAS_ACCESO.intentosMaximosCodigo - intentos
    return {
      codigos: codigos.map((c) => (c === vigente ? { ...c, intentos, usado: agotado } : c)),
      resultado: {
        ok: false,
        error: agotado
          ? { codigo: 'INTENTOS_AGOTADOS', mensaje: 'Demasiados intentos. Pide un código nuevo.' }
          : {
              codigo: 'CODIGO_NO_COINCIDE',
              mensaje: `El código no coincide. Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}.`,
            },
      },
    }
  }

  const usado = { ...vigente, usado: true }
  return {
    codigos: codigos.map((c) => (c === vigente ? usado : c)),
    resultado: { ok: true, valor: usado },
  }
}

export function crearSesion(datos: {
  tipo: TipoCuenta
  cuentaId: string
  ahora: string
  token?: string
}): SesionAcceso {
  return {
    tipo: datos.tipo,
    cuentaId: datos.cuentaId,
    creadaEn: datos.ahora,
    expiraEn: sumarMinutos(datos.ahora, REGLAS_ACCESO.diasSesion * 24 * 60),
    ...(datos.token ? { token: datos.token } : {}),
  }
}

export function sesionVigente(s: Pick<SesionAcceso, 'expiraEn'>, ahora: string): boolean {
  return s.expiraEn > ahora
}

export function crearPermisoAlta(datos: { telefono: string; token: string; ahora: string }): PermisoAlta {
  return {
    token: datos.token,
    telefono: datos.telefono,
    creadoEn: datos.ahora,
    expiraEn: sumarMinutos(datos.ahora, REGLAS_ACCESO.minutosAlta),
    usado: false,
  }
}

export function permisoAltaVigente(p: PermisoAlta, ahora: string): boolean {
  return !p.usado && p.expiraEn > ahora
}
