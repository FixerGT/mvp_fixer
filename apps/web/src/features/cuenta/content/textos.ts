/** Textos de la cuenta del cliente. Tú, frases cortas, lenguaje de negocio. */

export const MENU = {
  navegacion: 'Tu cuenta',
  secciones: [
    { href: '/mi-hogar', texto: 'Mi hogar' },
    { href: '/mi-hogar/saldo', texto: 'Saldo, factura y quejas' },
    { href: '/mi-hogar/datos', texto: 'Mis datos' },
  ],
  salir: 'Cerrar sesión',
  saliendo: 'Saliendo…',
  cerrarMenu: 'Cerrar menú',
} as const

export const EDITAR = {
  introPersonal: 'Tu nombre, tu teléfono y los municipios donde puedes trabajar.',
  introEquipo: 'Tu nombre en el equipo. Entras con tu teléfono y un código.',
  nombre: 'Nombre',
  telefono: 'Teléfono',
  telefonoAyuda: 'Con este número entras.',
  municipios: 'Municipios donde trabajas',
  rol: 'Tu lugar en el equipo',
  guardar: 'Guardar',
  guardando: 'Guardando…',
  listo: 'Listo, guardamos tus datos.',
  noEncontrada: 'No encontramos tu cuenta.',
} as const

export const DATOS = {
  titulo: 'Mis datos',
  texto: 'Qué guardamos, para qué, quién lo ve y por cuánto tiempo.',
  cuenta: 'Tu cuenta',
  nombre: 'Nombre',
  telefono: 'Teléfono',
  sinContrasena: 'Entras con tu teléfono y un código. No tienes contraseña.',
  paraQue: 'Para qué',
  quienLoVe: 'Quién lo ve',
  cuantoTiempo: 'Cuánto tiempo',
  opcional: 'Opcional',
  plazoPorConfirmar: 'Plazo por confirmar',
  noPedimos: 'Lo que no pedimos',
  cargando: 'Cargando…',
} as const

export const PRIVACIDAD = {
  titulo: 'Tus datos, tu decisión',
  descargar: 'Descargar mis datos',
  descargando: 'Preparando…',
  descargaTexto: 'Recibes un archivo con tu cuenta, tus casas y tus servicios.',
  descargaError: 'No pudimos preparar tus datos. Intenta de nuevo.',
  borrar: 'Borrar mi cuenta',
  borrarTitulo: '¿Borrar tu cuenta?',
  borrarTexto:
    'Quitamos tu nombre, tu teléfono y tus casas. Guardamos solo los montos y las facturas de tus servicios, porque la ley nos lo pide.',
  borrarAbierto: 'Tienes un servicio en curso. Podrás borrar tu cuenta cuando termine.',
  confirmar: 'Sí, borrar mi cuenta',
  borrando: 'Borrando…',
  cancelar: 'Mejor no',
  borrarError: 'No pudimos borrar tu cuenta. Intenta de nuevo.',
} as const

export const SEGUNDO_PASO = {
  titulo: 'Segundo paso al entrar',
  texto: 'Con un autenticador (como Google Authenticator), nadie entra a tu cuenta solo con el código del teléfono.',
  activo: 'Activado. Al entrar te pedimos también el código de tu autenticador.',
  activar: 'Activar segundo paso',
  preparando: 'Preparando…',
  paso1: '1. Abre tu autenticador y agrega una cuenta con esta clave.',
  clave: 'Clave',
  abrirApp: 'Abrir en mi autenticador',
  paso2: '2. Escribe el código de 6 dígitos que muestra tu autenticador.',
  codigo: 'Código de tu autenticador',
  confirmar: 'Confirmar',
  confirmando: 'Confirmando…',
  error: 'No pudimos activarlo. Intenta de nuevo.',
} as const
