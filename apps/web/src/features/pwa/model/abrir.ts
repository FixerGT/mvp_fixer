import type { TipoCuenta } from '@fixer/domain'

/** Pantalla con la que abre Fixer instalado en el teléfono, según quién tiene la sesión abierta. */
export function destinoAlAbrir(sesion: { tipo: TipoCuenta } | null): string {
  switch (sesion?.tipo) {
    case 'cliente':
      return '/mi-hogar'
    case 'proveedor':
      return '/proveedor'
    case 'equipo':
      return '/panel/resumen'
    case 'postulante':
      return '/trabaja/estado'
    default:
      return '/'
  }
}

/**
 * Ruta segura para abrir al tocar un aviso: solo rutas de este sitio. Cualquier otra cosa
 * (otro dominio, `javascript:`, texto raro) abre `/abrir`. Espejo de `rutaSegura` en `public/sw.js`.
 */
export function rutaDeAviso(url: unknown, origen: string): string {
  if (typeof url !== 'string' || !url) return '/abrir'
  try {
    const u = new URL(url, origen)
    return u.origin === origen ? `${u.pathname}${u.search}` : '/abrir'
  } catch {
    return '/abrir'
  }
}
