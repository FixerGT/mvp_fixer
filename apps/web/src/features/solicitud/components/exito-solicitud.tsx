'use client'

import { formatoTelefono } from '@fixer/domain'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { BotonCopiar } from '@/shared/ui/boton-copiar'
import { Boton, claseBoton } from '@/shared/ui/boton'
import { EXITO } from '../content/textos'

export function ExitoSolicitud({
  codigo,
  token,
  telefono,
  conCuenta = false,
  onOtra,
}: {
  codigo: string
  token: string
  telefono: string
  /** Con cuenta, la solicitud también queda en "Mis solicitudes". */
  conCuenta?: boolean
  onOtra: () => void
}) {
  const titulo = useRef<HTMLHeadingElement>(null)
  const ruta = `/s/${token}`
  const enlace = `${window.location.origin}${ruta}`

  useEffect(() => {
    titulo.current?.focus()
  }, [])

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-16 pt-8 font-ui sm:pt-14">
      <div className="text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-ok-l text-ok">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-10 w-10"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <h1
          ref={titulo}
          tabIndex={-1}
          className="mt-5 font-ui text-[28px] font-bold leading-tight tracking-tight outline-none sm:text-[32px]"
        >
          {EXITO.titulo}
        </h1>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-anil-l px-4 py-1.5 text-[15px] font-bold tabular-nums text-anil">
          Solicitud {codigo}
        </p>
        <p className="mt-4 text-[17px] text-ink">{EXITO.precio}.</p>
        {telefono && (
          <p className="mt-1 text-[15px] text-mut">
            Te escribimos al +502 {formatoTelefono(telefono)}.
          </p>
        )}
      </div>

      <section
        aria-labelledby="titulo-enlace"
        className="mt-8 rounded-card border border-line bg-white p-5"
      >
        <h2 id="titulo-enlace" className="font-ui text-lg font-bold tracking-tight">
          {EXITO.enlaceTitulo}
        </h2>
        <p className="mt-1 text-[15px] text-mut">
          {conCuenta ? EXITO.enlaceAyudaCuenta : EXITO.enlaceAyuda}
        </p>
        <div className="mt-4 flex items-center gap-2 rounded-control bg-soft p-2 pl-4">
          <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink" title={enlace}>
            {enlace}
          </span>
          <BotonCopiar valor={enlace} etiqueta="Copiar enlace privado" />
        </div>
      </section>

      <div className="mt-8 grid gap-3">
        <Link href={ruta} className={claseBoton('principal', 'w-full')}>
          {EXITO.verSolicitud}
        </Link>
        {conCuenta && (
          <Link href="/mi" className={claseBoton('secundario', 'w-full')}>
            {EXITO.misSolicitudes}
          </Link>
        )}
        <Boton variante="fantasma" onClick={onOtra} className="w-full">
          {EXITO.otra}
        </Boton>
      </div>
    </main>
  )
}
