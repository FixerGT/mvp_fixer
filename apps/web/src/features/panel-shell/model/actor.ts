import type { Actor, UsuarioInterno } from '@fixer/domain'

/** Con quién entra la demo la primera vez: una agente, el caso más común. */
export const USUARIO_POR_DEFECTO = 'u-lucia'

export const ETIQUETA_ROL: Record<string, string> = {
  admin: 'Admin',
  agente: 'Agente',
  cliente: 'Cliente',
  sistema: 'Automático',
}

/**
 * Elige con quién se está trabajando: el usuario guardado si sigue activo;
 * si no, el usuario por defecto; si no, el primero activo.
 */
export function elegirActor(
  usuarios: readonly UsuarioInterno[],
  idGuardado: string | null,
): Actor | null {
  const activos = usuarios.filter((u) => u.activo)
  const u =
    activos.find((x) => x.id === idGuardado) ??
    activos.find((x) => x.id === USUARIO_POR_DEFECTO) ??
    activos[0]
  return u ? { tipo: u.rol, id: u.id, nombre: u.nombre } : null
}

export function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre
}
