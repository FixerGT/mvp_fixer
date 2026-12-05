'use client'

import { FIXO_CONFIG, enlaceWhatsApp } from '@fixer/domain'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEnCliente } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'
import { NO_ENCONTRADA } from '../content/textos'
import { useSeguimiento } from '../hooks/use-seguimiento'
import { DetalleSeguimiento } from './detalle-seguimiento'

/** Seguimiento privado por token (enlace de WhatsApp). */
export function Seguimiento() {
  const { token } = useParams<{ token: string }>()
  const enCliente = useEnCliente()
  if (!enCliente) return <CargandoSeguimiento />
  return <Contenido token={token} />
}

export function CargandoSeguimiento() {
  return (
    <main
      className="mx-auto w-full max-w-5xl px-4 pt-6 font-ui"
      aria-busy="true"
      aria-label="Cargando tu solicitud"
    >
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-full bg-soft" />
        <div className="h-8 w-40 rounded bg-soft" />
      </div>
      <div className="mt-4 h-5 w-3/4 max-w-md rounded bg-soft" />
      <div className="mt-6 h-48 rounded-card bg-soft lg:max-w-[calc(100%-24rem)]" />
    </main>
  )
}

function Contenido({ token }: { token: string }) {
  const { solicitud, servicios, proveedores } = useSeguimiento(token)
  if (solicitud === undefined || !servicios) return <CargandoSeguimiento />
  if (solicitud === null) return <NoEncontrada />
  return (
    <DetalleSeguimiento
      solicitud={solicitud}
      servicios={servicios}
      proveedores={proveedores}
      ocultarDireccion
    />
  )
}

function NoEncontrada() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-14 pb-16 text-center font-ui">
      <div
        aria-hidden
        className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-sol-l text-sol-d"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-10 w-10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4.2-4.2" />
        </svg>
      </div>
      <h1 className="mt-5 font-ui text-[26px] font-bold leading-tight tracking-tight">
        {NO_ENCONTRADA.titulo}
      </h1>
      <p className="mt-3 text-[17px] text-mut">{NO_ENCONTRADA.texto}</p>
      <div className="mt-8 grid gap-3">
        <Link href="/solicitar" className={claseBoton('principal', 'w-full')}>
          {NO_ENCONTRADA.pedir}
        </Link>
        <a
          href={enlaceWhatsApp(
            FIXO_CONFIG.whatsapp.numeroAtencion,
            'Hola Fixer, no puedo abrir el enlace de mi solicitud',
          )}
          target="_blank"
          rel="noopener noreferrer"
          className={claseBoton('fantasma', 'w-full')}
        >
          Escribir a Fixer por WhatsApp
        </a>
      </div>
    </main>
  )
}