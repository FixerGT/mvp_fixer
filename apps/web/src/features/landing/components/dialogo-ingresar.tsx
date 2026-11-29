'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { esTelefonoGT, normalizarTelefono } from '@fixer/domain'
import { Boton } from '@/shared/ui/boton'
import { AvisoDemo } from '@/shared/ui/aviso-demo'
import { ENLACES, INGRESAR } from '../content/textos'
import { useLanding } from '../model/dialogo'

type Estado = { tipo: 'listo' } | { tipo: 'buscando' } | { tipo: 'error'; mensaje: string } | { tipo: 'sin-servicios' }

/**
 * "Ingresar" de la demo: busca tu servicio más reciente con tu número de WhatsApp
 * y te lleva a su seguimiento privado (/s/<token>).
 */
export function DialogoIngresar() {
  const { registrarIngresar } = useLanding()
  const router = useRouter()
  const dialogo = useRef<HTMLDialogElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  const [estado, setEstado] = useState<Estado>({ tipo: 'listo' })
  const id = useId()

  useEffect(() => {
    registrarIngresar(() => {
      setEstado({ tipo: 'listo' })
      dialogo.current?.showModal()
      campo.current?.focus()
    })
  }, [registrarIngresar])

  async function buscar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const valor = campo.current?.value ?? ''
    if (!esTelefonoGT(valor)) {
      setEstado({ tipo: 'error', mensaje: INGRESAR.errorFormato })
      campo.current?.focus()
      return
    }
    setEstado({ tipo: 'buscando' })
    const telefono = normalizarTelefono(valor)
    // El repositorio de la demo se carga solo al buscar: no pesa en el JS inicial.
    const { repositorio } = await import('@/shared/lib/repositorio')
    const solicitudes = await repositorio().listarSolicitudes({ texto: telefono })
    const reciente = solicitudes
      .filter((s) => normalizarTelefono(s.cliente?.telefono ?? '') === telefono)
      .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))[0]
    if (!reciente) {
      setEstado({ tipo: 'sin-servicios' })
      return
    }
    router.push(`/s/${reciente.token}`)
  }

  const error = estado.tipo === 'error' ? estado.mensaje : null

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-texto`}
      className="dialogo-ingresar m-auto w-[calc(100%-2rem)] max-w-[440px] rounded-[28px] bg-white p-0 text-ink shadow-float"
      onClick={(e) => {
        if (e.target === dialogo.current) dialogo.current?.close()
      }}
    >
      <div className="p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id={`${id}-titulo`} className="text-3xl">
            {INGRESAR.titulo}
          </h2>
          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            aria-label={INGRESAR.cerrar}
            className="-mt-1 -mr-2 grid h-11 w-11 place-items-center rounded-full text-mut hover:bg-soft hover:text-ink"
          >
            <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M3 3l10 10M13 3 3 13" />
            </svg>
          </button>
        </div>
        <p id={`${id}-texto`} className="mt-2 text-mut">
          {INGRESAR.texto}
        </p>

        <form onSubmit={buscar} noValidate className="mt-6">
          <label htmlFor={`${id}-tel`} className="block font-bold">
            {INGRESAR.etiqueta}
          </label>
          <input
            ref={campo}
            id={`${id}-tel`}
            name="telefono"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="5555 0000"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ''}`}
            onInput={() => estado.tipo !== 'listo' && estado.tipo !== 'buscando' && setEstado({ tipo: 'listo' })}
            className="font-ui mt-2 block min-h-[52px] w-full rounded-[14px] border-2 border-line bg-white px-4 text-lg tracking-wide text-ink placeholder:text-mut/60 focus:border-anil focus:outline-none aria-[invalid=true]:border-coral-d"
          />
          <p id={`${id}-ayuda`} className="mt-2 text-sm text-mut">
            {INGRESAR.ayuda}
          </p>
          {error && (
            <p id={`${id}-error`} role="alert" className="mt-2 text-sm font-semibold text-coral-d">
              {error}
            </p>
          )}

          <div aria-live="polite">
            {estado.tipo === 'sin-servicios' && (
              <div className="mt-5 rounded-[16px] bg-sol-l p-4">
                <p className="font-semibold text-ink">{INGRESAR.sinServicios}</p>
                <Link href={ENLACES.solicitar} className="mt-1 inline-block font-bold text-anil underline underline-offset-4">
                  {INGRESAR.invitacion}
                </Link>
              </div>
            )}
          </div>

          <Boton type="submit" className="mt-6 w-full" disabled={estado.tipo === 'buscando'}>
            {estado.tipo === 'buscando' ? INGRESAR.buscando : INGRESAR.boton}
          </Boton>
        </form>

        <div className="mt-6 flex flex-col gap-4 border-t border-line pt-5">
          <p className="text-sm text-mut">
            <Link href={ENLACES.miHogar} className="font-semibold text-anil underline underline-offset-4">
              Mi hogar
            </Link>
            {' · '}
            {INGRESAR.equipo}{' '}
            <Link href={ENLACES.panel} className="font-semibold text-anil underline underline-offset-4">
              {INGRESAR.equipoEnlace}
            </Link>
          </p>
          <AvisoDemo />
        </div>
      </div>
    </dialog>
  )
}

