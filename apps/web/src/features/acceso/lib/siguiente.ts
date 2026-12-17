/** Solo rutas internas absolutas (`/…`), sin `//` ni esquemas externos. */
export function rutaSiguienteValida(siguiente: string | null | undefined, fallback: string): string {
  const s = siguiente?.trim()
  // Sin `//`, sin `\\` (los navegadores lo leen como `/`) ni caracteres de control.
  // eslint-disable-next-line no-control-regex
  if (!s || !s.startsWith('/') || s.startsWith('//') || /[\\\u0000-\u001f]/.test(s)) return fallback
  return s
}

export type SesionTipoRuta = 'cliente' | 'equipo' | 'proveedor' | 'postulante'

/** Rutas de destino permitidas tras iniciar sesión, según el tipo de cuenta. */
export function rutaPermitida(tipo: SesionTipoRuta, ruta: string): boolean {
  if (tipo === 'postulante') return ruta === '/trabaja/estado' || ruta.startsWith('/trabaja/estado?')
  if (ruta.startsWith('/panel')) return tipo === 'equipo'
  if (ruta.startsWith('/proveedor')) return tipo === 'proveedor'
  if (tipo === 'cliente') return true
  if (tipo === 'equipo') return ruta.startsWith('/panel')
  return ruta.startsWith('/proveedor')
}

export function rutaSiguientePara(
  tipo: SesionTipoRuta,
  siguiente: string | null | undefined,
  fallback: string,
): string {
  const candidata = rutaSiguienteValida(siguiente, fallback)
  return rutaPermitida(tipo, candidata) ? candidata : fallback
}