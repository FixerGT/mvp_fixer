/**
 * Rutas que se usan desde varias features. Si una cambia, se cambia aquí.
 *
 * `crearCuenta`: mientras no exista `/crear-cuenta`, la cuenta nueva se abre en
 * `/ingresar?modo=crear`. Cuando exista, basta con cambiar esta línea.
 */
export const RUTAS = {
  inicio: '/',
  ingresar: '/ingresar',
  crearCuenta: '/ingresar?modo=crear',
  miHogar: '/mi-hogar',
  misDatos: '/mi-hogar/datos',
  solicitar: '/solicitar',
  trabaja: '/trabaja',
  entrarPersonal: '/proveedor/entrar',
  personal: '/proveedor',
  entrarEquipo: '/equipo/entrar',
  panel: '/panel',
  panelResumen: '/panel/resumen',
  nuevaPorTelefono: '/panel/solicitudes/nueva',
  bitacora: '/panel/bitacora',
  demo: '/demo',
} as const

/** Modo de prueba: datos en el navegador y el código de acceso en pantalla. */
export function modoPrueba(): boolean {
  return process.env.NEXT_PUBLIC_FIXER_MOCK === '1'
}
