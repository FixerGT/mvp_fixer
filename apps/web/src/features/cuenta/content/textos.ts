/** Textos de la cuenta del cliente. Tú, frases cortas, lenguaje de negocio. */

export const MENU = {
  navegacion: 'Tu cuenta',
  secciones: [
    { href: '/mi-hogar', texto: 'Mi hogar' },
    { href: '/mi-hogar/datos', texto: 'Mis datos' },
  ],
  salir: 'Salir',
  saliendo: 'Saliendo…',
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
