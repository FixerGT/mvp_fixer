/**
 * Textos del landing. Todo lo que lee el visitante vive aquí.
 * Reglas: tú (nunca vos), frases cortas, lenguaje de negocio.
 * No se dicen "app", "plataforma", "programa", "sistema" ni "CRM".
 */
import { FIXO_CONFIG, MUNICIPIOS, OFICIOS, REGLAS_ACCESO, TURNOS_BASE } from '@fixer/domain'
import { RUTAS } from '@/shared/lib/rutas'

/** Lo que eligió la persona en el selector de la portada. */
export type Rol = 'cliente' | 'oficio'

export const ENLACES = {
  solicitar: RUTAS.solicitar,
  ingresar: RUTAS.ingresar,
  crearCuenta: RUTAS.crearCuenta,
  trabaja: RUTAS.trabaja,
  proveedorEntrar: RUTAS.entrarPersonal,
  miHogar: RUTAS.miHogar,
  panel: RUTAS.panel,
  proveedor: RUTAS.personal,
  terminos: '/terminos',
  privacidad: '/privacidad',
  whatsapp: `https://wa.me/502${FIXO_CONFIG.whatsapp.numeroAtencion}`,
} as const

const NOMBRE_PAGO = { transferencia: 'transferencia', tarjeta: 'tarjeta', efectivo: 'efectivo' } as const

/** "transferencia, tarjeta o efectivo", según las formas de pago que hoy acepta Fixer. */
const formasDePago = (() => {
  const n = FIXO_CONFIG.metodosPago.map((m) => NOMBRE_PAGO[m])
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} o ${n.at(-1)}` : (n[0] ?? '')
})()
const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

const tel = FIXO_CONFIG.whatsapp.numeroAtencion
export const WHATSAPP_VISIBLE = `${tel.slice(0, 4)}-${tel.slice(4)}`

export const NAV = [
  { href: '#como-funciona', texto: 'Cómo funciona' },
  { href: '#oficios', texto: 'Oficios' },
  { href: '#preguntas', texto: 'Preguntas' },
] as const

export const HERO: Record<Rol, { pestana: string; titulo: string; texto: string }> = {
  cliente: {
    pestana: 'Necesito un servicio',
    titulo: 'Tu casa, resuelta.',
    texto: 'Pides la limpieza, te confirmamos el precio y llega personal verificado el día y el turno que elegiste.',
  },
  oficio: {
    pestana: 'Quiero dar servicio',
    titulo: 'Tu trabajo, con más servicios.',
    texto: 'Te postulas como personal de limpieza, nuestro equipo revisa tu perfil y te asigna servicios cerca de ti, en tu horario.',
  },
}

export const PASOS: Record<Rol, { titulo: string; texto: string }[]> = {
  cliente: [
    { titulo: 'Cuentas qué necesitas', texto: 'El tipo de limpieza, tu zona y el turno.' },
    { titulo: 'Te confirmamos el precio', texto: 'Antes de agendar. Sin cobros sorpresa.' },
    {
      titulo: 'Pagas como prefieras',
      texto: `${conMayuscula(formasDePago)}.`,
    },
    {
      titulo: 'Llega personal verificado',
      texto: 'Al terminar, confirmas cómo quedó y calificas.',
    },
  ],
  oficio: [
    { titulo: 'Te postulas', texto: 'Tu experiencia, tu municipio y tu horario.' },
    { titulo: 'Fixer lo revisa', texto: 'Nuestro equipo valida tus datos y te llama.' },
    { titulo: 'Recibes servicios cerca de ti', texto: 'Los ves en tu teléfono, según tu zona y tu horario.' },
    { titulo: 'Creces con calificaciones', texto: 'Cada buen trabajo suma a tu perfil.' },
  ],
}

export const ASI_FUNCIONA = {
  titulo: 'Así funciona.',
  cambiar: {
    cliente: '¿Quieres trabajar con Fixer? Mira cómo funciona para ti',
    oficio: '¿Necesitas un servicio? Mira cómo funciona para ti',
  },
} as const

/** Seis momentos de la historia de Don Neto. Rótulos de 3 a 7 palabras. */
export const HISTORIA = {
  titulo: 'Conoce a Don Neto.',
  descripcion:
    'Historia ilustrada: a una persona se le riega el café en la sala. Pide la limpieza en Fixer desde su teléfono, le confirman el precio y, en el turno que eligió, llega Don Neto. Barre, recoge y la casa queda resuelta. Al final, la persona califica con cinco estrellas.',
  momentos: [
    {
      rotulo: 'Se te regó el café.',
      apoyo: 'Pasa en cualquier casa.',
      alt: 'En la sala, la taza cae de la mesa y el café mancha el piso.',
    },
    {
      rotulo: 'Pides la limpieza en Fixer.',
      apoyo: 'Eliges el servicio, el día y el turno.',
      alt: 'Desde su teléfono, la persona pide una limpieza básica en Fixer.',
    },
    {
      rotulo: 'Te confirmamos el precio.',
      apoyo: 'Antes de agendar. Sabes cuánto pagas.',
      alt: 'En el teléfono aparece el aviso de precio confirmado.',
    },
    {
      rotulo: 'Don Neto llega a tu turno.',
      apoyo: 'El día y el turno que elegiste.',
      alt: 'Un reloj marca el turno de la mañana y Don Neto entra por la puerta.',
    },
    {
      rotulo: 'Barre y recoge con cuidado.',
      apoyo: 'Personal verificado por Fixer.',
      alt: 'Don Neto barre la mancha y la taza vuelve a la mesa.',
    },
    {
      rotulo: 'Casa resuelta. Tú calificas.',
      apoyo: `Tienes ${FIXO_CONFIG.horasConfirmacion} horas para confirmar.`,
      alt: 'La sala queda limpia y la persona califica con cinco estrellas.',
    },
  ],
} as const

export const EQUIPO = {
  titulo: 'Detrás hay un equipo.',
  texto: 'Personas de Fixer acompañan cada servicio, de principio a fin.',
  tareas: [
    { verbo: 'Validan', texto: 'Revisan cada solicitud y cada perfil.' },
    { verbo: 'Cotizan', texto: 'Te confirman el precio antes de agendar.' },
    { verbo: 'Asignan', texto: 'Eligen a quien trabaja cerca y en tu turno.' },
    { verbo: 'Resuelven', texto: 'Si algo falló, atienden tu reclamo con las fotos del servicio.' },
  ],
} as const

const [manana, tarde] = TURNOS_BASE
const hora = (h: string) => String(Number(h.slice(0, 2)))

export const CONFIANZA = {
  titulo: 'Reglas claras para los dos lados.',
  datos: [
    { cifra: 'Verificado', texto: 'Todo el personal pasa por la revisión de nuestro equipo. Sabes quién llega.' },
    { cifra: '3 + 3', texto: 'fotos de antes y después, con hora. Solo tú y nuestro equipo las ven.' },
    {
      cifra: `${FIXO_CONFIG.horasConfirmacion} h`,
      texto: 'para confirmar que todo quedó bien o abrir un reclamo.',
    },
    {
      cifra: `${FIXO_CONFIG.retencionDpiDias} días`,
      texto: 'y el DPI de quien trabaja con nosotros se borra, después de verificarlo.',
    },
    { cifra: String(MUNICIPIOS.length), texto: 'municipios del departamento de Guatemala.' },
    {
      cifra: `${TURNOS_BASE.length} turnos`,
      texto: `${manana.nombre}, de ${hora(manana.inicio)} a ${hora(manana.fin)}. ${tarde.nombre}, de ${hora(tarde.inicio)} a ${hora(tarde.fin)}.`,
    },
  ],
} as const

/** Qué es Fixer: quiénes somos y a quién le abrimos la puerta. */
export const QUE_ES_FIXER = {
  titulo: 'Qué es Fixer.',
  descripcion:
    'Limpieza de casas y apartamentos en el departamento de Guatemala, con personal verificado y precio confirmado antes de agendar.',
  valores: ['Honestidad', 'Responsabilidad', 'Respeto', 'Inclusión'],
  inclusion: 'Abrimos oportunidades a personas de 40 años o más y a migrantes guatemaltecos que retornaron.',
  enlace: 'Postularme como personal',
} as const

export const DESCRIPCION_OFICIO: Record<(typeof OFICIOS)[number]['id'], string> = {
  limpieza: 'Básica, profunda, de mudanza y recurrente.',
  plomeria: 'Fugas, llaves y tuberías.',
  electricidad: 'Tomacorrientes, lámparas y revisiones.',
  albanileria: 'Reparaciones y acabados.',
}

export const OFICIOS_TEXTO = {
  titulo: 'Hoy, limpieza. Después, cada oficio de tu casa.',
  texto: 'Empezamos con uno, bien hecho.',
  estado: { disponible: 'Disponible', pronto: 'Pronto' },
  otro: '¿Tienes otro oficio?',
  otroEnlace: 'Cuéntanos al postularte',
} as const

export const listaMunicipios = (() => {
  const nombres = MUNICIPIOS.map((m) => m.nombre)
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}.`
})()

export const PREGUNTAS = {
  titulo: 'Preguntas frecuentes',
  lista: [
    {
      p: '¿Cuánto cuesta?',
      r: 'Ves un precio desde. El precio final te lo confirmamos antes de agendar, según el tamaño y el estado del lugar.',
    },
    {
      p: '¿Cómo pago?',
      r: `Con ${formasDePago}, sin recargo. Te mandamos el enlace de pago y tu reserva queda confirmada al pagar.`,
    },
    {
      p: '¿Necesito contraseña?',
      r: `No. Entras con tu teléfono y un código de ${REGLAS_ACCESO.digitosCodigo} dígitos que te mandamos.`,
    },
    {
      p: '¿Qué pasa con mis datos y mi DPI?',
      r: `Pedimos solo lo necesario para el servicio. El DPI y los documentos con los que verificamos al personal se borran a los ${FIXO_CONFIG.retencionDpiDias} días. A ti nunca te pedimos el DPI.`,
    },
    {
      p: '¿Dónde atienden?',
      r: `En ${MUNICIPIOS.length} municipios del departamento de Guatemala: ${listaMunicipios}`,
    },
    {
      p: '¿Puedo cancelar?',
      r: 'Sí, antes de que empiece el servicio. Fixer te confirma la política final al agendar.',
    },
    {
      p: '¿Cómo me asignan servicios si trabajo con Fixer?',
      r: 'Según tu perfil, tu zona y tu horario. Postularte no garantiza servicios, pero te llamamos cuando hay uno cerca.',
    },
    {
      p: '¿Qué oficios vienen después?',
      r: 'Plomería, electricidad y albañilería. Si tienes otro oficio, cuéntanos al postularte.',
    },
  ],
} as const

export const CTA_FINAL: Record<Rol, { titulo: string; texto: string }> = {
  cliente: {
    titulo: 'Pide tu primera limpieza.',
    texto: 'Te confirmamos el precio antes de agendar.',
  },
  oficio: {
    titulo: 'Suma tu servicio a Fixer.',
    texto: 'Postúlate. Te llamamos si hay servicios cerca.',
  },
}

interface Enlace {
  texto: string
  href: string
}

/**
 * Botones de entrada sin sesión. Cada rol tiene sus dos rutas fijas:
 * cliente → Ingresar o Crear cuenta; quien quiere trabajar → Ingresar o Postularme.
 */
export const ACCESO_POR_ROL: Record<Rol, { ingresar: Enlace; alta: Enlace }> = {
  cliente: {
    ingresar: { texto: 'Ingresar', href: ENLACES.ingresar },
    alta: { texto: 'Crear cuenta', href: ENLACES.crearCuenta },
  },
  oficio: {
    ingresar: { texto: 'Ingresar', href: ENLACES.proveedorEntrar },
    alta: { texto: 'Postularme', href: ENLACES.trabaja },
  },
}

/** Con sesión abierta, la portada lleva a lo suyo. No cambia con el selector de rol. */
export const CTA_POR_SESION: Record<
  'cliente' | 'equipo' | 'proveedor' | 'postulante',
  { principal: Enlace; secundario?: Enlace }
> = {
  cliente: {
    principal: { texto: 'Mi hogar', href: ENLACES.miHogar },
    secundario: { texto: 'Pedir limpieza', href: ENLACES.solicitar },
  },
  equipo: { principal: { texto: 'Ir al panel', href: ENLACES.panel } },
  proveedor: { principal: { texto: 'Mis servicios', href: ENLACES.proveedor } },
  postulante: { principal: { texto: 'Ver cómo va', href: RUTAS.estadoPostulacion } },
}

export const PIE = {
  whatsapp: `WhatsApp ${WHATSAPP_VISIBLE}`,
  terminos: 'Términos',
  privacidad: 'Privacidad',
  miHogar: 'Mi hogar',
  trabaja: 'Postularme como personal',
  derechos: '© 2026 Fixer · Guatemala',
} as const
