'use client'

import type { Actor, UsuarioInterno } from '@fixer/domain'
import { useEffect, useId, useRef, useState } from 'react'
import { AvisoDemo } from '@/shared/ui/aviso-demo'
import { ReiniciarDemo } from './reiniciar-demo'
import { SelectorUsuario } from './selector-usuario'

/** Menú de cuenta en móvil: usuario demo y reinicio, sin saturar la barra superior. */
export function MenuCuentaMovil({
  actor,
  usuarios,
}: {
  actor: Actor
  usuarios: UsuarioInterno[]
}) {
  const [abierto, setAbierto] = useState(false)
  const idHoja = useId()
  const btnRef = useRef<HTMLButtonElement>(null)
  const hojaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const enEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setAbierto(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('keydown', enEscape)
    hojaRef.current?.querySelector<HTMLElement>('select')?.focus()
  }, [abierto])

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-expanded={abierto}
        aria-controls={idHoja}
        onClick={() => setAbierto((v) => !v)}
        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-control border border-line bg-soft font-semibold text-anil"
        aria-label="Cuenta y demo"
      >
        <span aria-hidden className="text-[15px] leading-none">
          {actor.nombre.charAt(0)}
        </span>
      </button>
      {abierto && (
        <div
          className="fixed inset-0 z-40 bg-ink/30"
          onClick={() => {
            setAbierto(false)
            btnRef.current?.focus()
          }}
          aria-hidden
        />
      )}
      <div
        ref={hojaRef}
        id={idHoja}
        role="dialog"
        aria-label="Cuenta y demo"
        hidden={!abierto}
        className={`fixed inset-x-0 top-14 z-50 max-h-[min(70dvh,420px)] overflow-y-auto rounded-b-card border-b border-line bg-white px-4 py-4 shadow-2xl ${
          abierto ? '' : 'pointer-events-none'
        }`}
      >
        <AvisoDemo className="mb-3 w-full justify-center" />
        <SelectorUsuario actor={actor} usuarios={usuarios} />
        <div className="mt-3 border-t border-line pt-3">
          <p className="mb-1 text-[12px] font-semibold text-mut">Demo</p>
          <ReiniciarDemo />
        </div>
      </div>
    </>
  )
}