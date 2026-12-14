/** Textos de las tres entradas. Tú, frases cortas, lenguaje de negocio. */
import { REGLAS_ACCESO, type TipoCuenta } from '@fixer/domain'

export interface TextosEntrada {
  titulo: string
  texto: string
}

export const ENTRADAS: Record<TipoCuenta | 'cliente-nuevo', TextosEntrada> = {
  cliente: { titulo: 'Entra con tu teléfono', texto: 'Te mandamos un código. Sin contraseñas.' },
  'cliente-nuevo': { titulo: 'Crea tu cuenta', texto: 'Empieza con tu teléfono. Te mandamos un código.' },
  proveedor: { titulo: 'Mis servicios', texto: 'Entra con el teléfono que registraste con Fixer.' },
  equipo: { titulo: 'Entrar al panel', texto: 'Solo para quien trabaja en Fixer.' },
  postulante: {
    titulo: 'Cómo va tu postulación',
    texto: 'Entra con el teléfono que usaste al postularte. Te mandamos un código.',
  },
}

/** `/ingresar` verificó el teléfono, pero no hay cuenta: se ofrece crearla sin otro código. */
export const SIN_CUENTA = {
  titulo: 'Aún no tienes cuenta con este número',
  texto: 'Puedes crearla ahora mismo. Ya verificamos tu teléfono: no hace falta otro código.',
  crear: 'Crear mi cuenta',
  otroNumero: 'Usar otro número',
} as const

/** `/crear-cuenta` con un teléfono que ya tenía cuenta: entra y se lo decimos al llegar. */
export const YA_TENIAS_CUENTA = {
  aMiHogar: 'Ya tenías cuenta: te llevamos a Mi hogar.',
  aOtraPantalla: 'Ya tenías cuenta con este número: seguimos donde ibas.',
} as const

/** Entrada de cliente con la sesión ya abierta (p. ej. al volver con Atrás). */
export const SESION_ABIERTA = {
  titulo: 'Ya entraste con tu cuenta',
  texto: 'Sigue en Mi hogar. Si quieres usar otro número, primero cierra la sesión.',
  ir: 'Ir a Mi hogar',
  salir: 'Cerrar sesión',
} as const

export const CODIGO = {
  telefono: 'Teléfono',
  telefonoAyuda: '8 dígitos.',
  pedir: 'Recibir código',
  pidiendo: 'Enviando…',
  titulo: 'Escribe el código',
  enviado: (telefono: string) => `Te lo mandamos al +502 ${telefono}.`,
  etiqueta: `Código de ${REGLAS_ACCESO.digitosCodigo} dígitos`,
  ayuda: `Vale por ${REGLAS_ACCESO.minutosValidezCodigo} minutos.`,
  entrar: 'Entrar',
  entrando: 'Entrando…',
  otro: 'Pedir otro código',
  otroEnviado: 'Te mandamos un código nuevo.',
  cambiar: 'Cambiar teléfono',
  pruebaTexto: 'Modo de prueba: no mandamos mensajes.',
  pruebaCodigo: 'Tu código',
} as const

/** Primera entrada a una cuenta que abrió nuestro equipo durante una llamada. */
export const COMPLETAR = {
  titulo: 'Confirma tus datos',
  texto: 'Nuestro equipo abrió tu cuenta cuando llamaste. Revisa tu nombre y acepta el aviso de privacidad.',
  nombre: 'Tu nombre completo',
  nombreAyuda: 'Nombre y apellido.',
  privacidad: 'Acepto el aviso de privacidad',
  leer: 'Leer el aviso',
  guardar: 'Guardar y seguir',
  guardando: 'Guardando…',
} as const

export const ALTA = {
  nombreTitulo: '¿Cómo te llamas?',
  nombreTexto: 'Así sabemos a quién atender.',
  nombre: 'Tu nombre',
  continuar: 'Continuar',
  comoTitulo: '¿Cómo es tu casa?',
  comoTexto: 'Un nombre corto y cuántos cuartos tiene.',
  comoConsejo: 'Ponle un nombre que reconozcas: «Casa» o «Apto de mamá».',
  dondeTitulo: '¿Dónde está?',
  dondeTexto: 'Municipio, zona y la calle. Solo la ve quien va a limpiar.',
  dondeConsejo: 'La zona va del 1 al 25. Si no tiene, déjala vacía.',
  entradaTitulo: '¿Cómo se entra?',
  entradaTexto: 'Garita, recepción o directo. Una frase basta.',
  entradaConsejo: 'Por ejemplo: tocar el timbre y decir que vienes de Fixer.',
  crear: 'Crear cuenta',
  creando: 'Creando…',
  atras: 'Atrás',
} as const

/** Segundo paso del equipo: código de la app de autenticación. */
export const SEGUNDO_PASO = {
  etiqueta: 'Código de tu autenticador',
  ayuda: 'Solo si ya la activaste. Son 6 dígitos y cambian cada 30 segundos.',
} as const

/** Entrar con WhatsApp: nos escribes tú, y así sabemos que el número es tuyo. */
export const WHATSAPP = {
  entrar: 'Entrar con WhatsApp',
  preparando: 'Preparando…',
  titulo: 'Escríbenos por WhatsApp',
  texto: 'Toca el botón, envía el mensaje que ya está escrito y vuelve aquí. Entras solo.',
  abrir: 'Abrir WhatsApp',
  esperando: 'Esperando tu mensaje…',
  mismoNumero: (telefono: string) => `Escríbenos desde el +502 ${telefono}: es el número con el que entras.`,
  vencio: 'Se acabó el tiempo. Intenta de nuevo.',
  noDisponible: 'Entrar con WhatsApp todavía no está disponible. Recibe un código.',
  prefieroCodigo: 'Prefiero recibir un código',
  cambiar: 'Cambiar teléfono',
} as const

/** Pantalla que ve el equipo la primera vez, antes de abrir el panel. */
export const SEGUNDO_PASO_OBLIGATORIO = {
  titulo: 'Activa tu segundo paso',
  texto: 'Para cuidar los datos de los clientes, necesitamos que también entres con el código de tu autenticador. Te toma un minuto y solo se hace una vez.',
} as const
