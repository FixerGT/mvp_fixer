'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { useSalir } from '@/features/acceso/hooks/use-salir'
import { MENU } from '../content/textos'

/** Menú de la cuenta: tus datos y, al final, cerrar sesión. */
export function MenuCuenta({
  nombre,
  detalle,
  destinoSalida,
  enlaces,
  marca,
}: {
  nombre: string
  detalle?: string
  destinoSalida: string
  enlaces: readonly { href: string; texto: string }[]
  marca?: string
}) {
  const salir = useSalir(destinoSalida)
  const ruta = usePathname()
  const [abierto, setAbierto] = useState(false)
  const [saliendo, setSaliendo] = useState(false)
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
    menuRef.current?.querySelector<HTMLElement>('a, button')?.focus()
    return () => document.removeEventListener('keydown', alTecla)
  }, [abierto])

  function cerrar() {
    setAbierto(false)
    btnRef.current?.focus()
  }

  return (
    <div className="relative" data-tour={marca}>
      <button
        ref={btnRef}
        type="button"
        aria-expanded={abierto}
        aria-controls={idMenu}
        aria-haspopup="menu"
        onClick={() => setAbierto((v) => !v)}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control border border-line bg-soft px-2 font-semibold text-anil lg:min-w-0 lg:px-2.5"
      >
        <span
          aria-hidden
          className="flex size-7 items-center justify-center rounded-full bg-anil text-[13px] text-white"
        >
          {nombre.trim().charAt(0) || '·'}
        </span>
        {/* El nombre accesible sale del texto (no de un aria-label distinto del que se ve). */}
        <span className="sr-only">Cuenta de {nombre}</span>
        <span aria-hidden className="hidden max-w-[140px] truncate text-[13px] text-ink lg:inline">{nombre}</span>
      </button>
      {abierto && (
        <button type="button" className="fixed inset-0 z-40 bg-transparent" aria-label={MENU.cerrarMenu} onClick={cerrar} />
      )}
      <div
        ref={menuRef}
        id={idMenu}
        role="menu"
        hidden={!abierto}
        className={`absolute top-[calc(100%+4px)] right-0 z-50 w-[min(280px,calc(100vw-24px))] rounded-card border border-line bg-white p-2 shadow-float ${
          abierto ? '' : 'pointer-events-none'
        }`}
      >
        <p className="px-2 pt-1 text-[13px] font-semibold text-ink">{nombre}</p>
        {detalle && <p className="px-2 pb-1 text-[12px] text-mut">{detalle}</p>}
        {enlaces.map((e) => (
          <Link
            key={e.href}
            href={e.href}
            role="menuitem"
            aria-current={ruta === e.href ? 'page' : undefined}
            onClick={() => setAbierto(false)}
            className="flex min-h-11 items-center rounded-control px-2 font-semibold text-ink hover:bg-soft"
          >
            {e.texto}
          </Link>
        ))}
        <button
          type="button"
          role="menuitem"
          disabled={saliendo}
          className="flex min-h-11 w-full items-center rounded-control px-2 text-left font-semibold text-mut hover:bg-soft hover:text-ink disabled:opacity-60"
          onClick={() => {
            setSaliendo(true)
            setAbierto(false)
            void salir()
          }}
        >
          {saliendo ? MENU.saliendo : MENU.salir}
        </button>
      </div>
    </div>
  )
}
