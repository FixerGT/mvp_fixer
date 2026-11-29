'use client'

import type { Actor, UsuarioInterno } from '@fixer/domain'
import { MenuUsuario } from './menu-usuario'

/** Avatar de cuenta en móvil (la barra superior ya incluye el menú completo en desktop). */
export function MenuCuentaMovil({
  actor,
  usuarios,
}: {
  actor: Actor
  usuarios: UsuarioInterno[]
}) {
  return <MenuUsuario actor={actor} usuarios={usuarios} />
}