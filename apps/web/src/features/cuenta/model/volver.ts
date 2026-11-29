/** A dónde vuelve el cliente después de entrar si no se indica otra cosa. */
export const VOLVER_POR_DEFECTO = '/mi'

/** Espacios, caracteres de control y la barra invertida (que el navegador lee como "/"). */
const NO_PERMITIDOS = /[\s\u0000-\u001f\u007f\\]/

/**
 * Ruta segura para `?volver=`: solo rutas de este sitio.
 * Debe empezar con "/" y no con "//" (que el navegador trata como otro sitio),
 * y no puede llevar espacios, caracteres de control ni barras invertidas.
 */
export function rutaVolver(
  valor: string | null | undefined,
  porDefecto = VOLVER_POR_DEFECTO,
): string {
  if (!valor || valor.length > 512) return porDefecto
  if (!valor.startsWith('/') || valor.startsWith('//')) return porDefecto
  if (NO_PERMITIDOS.test(valor)) return porDefecto
  return valor
}

/** "/entrar?volver=%2Fsolicitar" */
export function rutaEntrar(volver: string): string {
  return `/entrar?volver=${encodeURIComponent(rutaVolver(volver))}`
}
