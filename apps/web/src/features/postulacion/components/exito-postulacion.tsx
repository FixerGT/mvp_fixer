'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { RUTAS } from '@/shared/lib/rutas'
import { claseBoton } from '@/shared/ui/boton'
import { BotonCopiar } from '@/shared/ui/boton-copiar'
import { EXITO_POSTULACION } from '../content/textos'

export function ExitoPostulacion({ referencia }: { referencia: string }) {
  const titulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titulo.current?.focus()
  }, [])

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-8 pt-8 font-ui sm:pt-10">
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
          className="mt-5 font-ui text-[26px] font-bold leading-tight tracking-tight outline-none sm:text-[30px]"
        >
          {EXITO_POSTULACION.titulo}
        </h1>
        <p className="mt-4 text-sm text-mut">{EXITO_POSTULACION.referenciaAyuda}</p>
        <p className="mt-3 font-mono text-[clamp(1.5rem,6vw,2.25rem)] font-bold tracking-wide text-anil">
          {referencia}
        </p>
        <div className="mt-4 flex justify-center">
          <BotonCopiar valor={referencia} etiqueta="Copiar referencia" />
        </div>
      </div>

      <section className="mt-8 rounded-card border border-line bg-white p-5">
        <h2 className="font-ui text-lg font-bold">{EXITO_POSTULACION.queSigueTitulo}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-mut">{EXITO_POSTULACION.queSigue}</p>
      </section>

      <Link href={RUTAS.estadoPostulacion} className={claseBoton('principal', 'mt-8 w-full')}>
        {EXITO_POSTULACION.verComoVa}
      </Link>
      <Link href="/" className={claseBoton('secundario', 'mt-3 w-full')}>
        {EXITO_POSTULACION.inicio}
      </Link>
    </div>
  )
}