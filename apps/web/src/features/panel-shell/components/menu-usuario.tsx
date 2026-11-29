'use client'

import type { Actor, UsuarioInterno } from '@fixer/domain'
import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { guardarSesion } from '@/features/acceso/hooks/use-sesion'
import { ETIQUETA_ROL } from '../model/actor'
import { ReiniciarDemo } from './reiniciar-demo'

/** Menú de usuario: rol, modo demo y cierre de sesión. */
export function MenuUsuario({
  actor,
  usuarios,
}: {
  actor: Actor
  usuarios: UsuarioInterno[]
}) {
  const [abierto, setAbierto] = useState(false)
  const idMenu = useId()
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setAbierto(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('keydown', alTecla)
    menuRef.current?.querySelector<HTMLElement>('button, a, select')?.focus()
    return () => document.removeEventListener('keydown', alTecla)
  }, [abierto])

  return (
    <div className="relative" data-tour="menu-usuario">
      <button
        ref={btnRef}
        type="button"
        aria-expanded={abierto}
        aria-controls={idMenu}
        onClick={() => setAbierto((v) => !v)}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control border border-line bg-soft px-2 font-semibold text-anil lg:min-w-0 lg:px-2.5"
        aria-label={`Cuenta de ${actor.nombre}`}
      >
        <span
          aria-hidden
          className="flex size-7 items-center justify-center rounded-full bg-anil text-[13px] text-white"
        >
          {actor.nombre.charAt(0)}
        </span>
        <span className="hidden max-w-[120px] truncate text-[13px] text-ink lg:inline">
          {actor.nombre}
        </span>
      </button>
      {abierto && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-transparent"
          aria-label="Cerrar menú"
          onClick={() => {
            setAbierto(false)
            btnRef.current?.focus()
          }}
        />
      )}
      <div
        ref={menuRef}
        id={idMenu}
        role="menu"
        hidden={!abierto}
        className={`absolute top-[calc(100%+4px)] right-0 z-50 w-[min(300px,calc(100vw-24px))] rounded-card border border-line bg-white p-3 shadow-float ${
          abierto ? '' : 'pointer-events-none'
        }`}
      >
        <p className="px-1 text-[13px] font-semibold text-ink">{actor.nombre}</p>
        <p className="px-1 text-[12px] text-mut">{ETIQUETA_ROL[actor.tipo] ?? actor.tipo}</p>
        <label className="mt-3 block px-1">
          <span className="mb-1 block text-[12px] font-semibold text-mut">Modo demo: ver como…</span>
          <select
            value={actor.id}
            onChange={(e) => {
              guardarSesion({ tipo: 'equipo', id: e.target.value })
              setAbierto(false)
            }}
            className="h-10 w-full rounded-control border border-line bg-white px-2 text-[13px] font-medium"
          >
            {usuarios
              .filter((u) => u.activo)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre} · {ETIQUETA_ROL[u.rol]}
                </option>
              ))}
          </select>
        </label>
        <div className="mt-3 border-t border-line pt-3">
          <ReiniciarDemo />
        </div>
        <Link
          role="menuitem"
          href="/ingresar"
          className="mt-2 flex min-h-11 items-center rounded-control px-2 font-semibold text-mut hover:bg-soft hover:text-ink"
          onClick={() => setAbierto(false)}
        >
          Cerrar sesión
        </Link>
      </div>
    </div>
  )
}