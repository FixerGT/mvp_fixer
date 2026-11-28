'use client'

import type { Actor, UsuarioInterno } from '@fixer/domain'
import { useId } from 'react'
import { guardarUsuarioActivo } from '../hooks/use-panel'
import { ETIQUETA_ROL } from '../model/actor'

/** "Entrar como": en la demo no hay contraseña; se elige el usuario y su rol. */
export function SelectorUsuario({
  actor,
  usuarios,
  compacto = false,
}: {
  actor: Actor
  usuarios: UsuarioInterno[]
  compacto?: boolean
}) {
  const id = useId()
  return (
    <div className={compacto ? 'min-w-0 flex-1' : ''}>
      <label
        htmlFor={id}
        className={compacto ? 'sr-only' : 'mb-1 block text-[12px] font-semibold text-mut'}
      >
        Entrar como
      </label>
      <select
        id={id}
        value={actor.id}
        onChange={(e) => guardarUsuarioActivo(e.target.value)}
        className="h-9 w-full min-w-0 truncate rounded-control border border-line bg-white px-2 text-[13px] font-medium"
      >
        {usuarios
          .filter((u) => u.activo)
          .map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre} · {ETIQUETA_ROL[u.rol]}
            </option>
          ))}
      </select>
    </div>
  )
}
