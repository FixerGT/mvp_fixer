'use client'

import type { Direccion } from '@fixer/domain'
import { useEffect, useRef, useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { sesionCliente } from '@/shared/lib/sesion'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { DIRECCIONES } from '../content/textos'
import { borradorDireccion, type DireccionBorrador } from '../model/direccion'
import { FormularioDireccion } from './formulario-direccion'
import { ResumenDireccion } from './resumen-direccion'
import { useCuentaActiva } from './zona-cliente'

export function MisDirecciones() {
  const { token, cliente } = useCuentaActiva()
  /** null = viendo la lista. */
  const [editando, setEditando] = useState<DireccionBorrador | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [quitando, setQuitando] = useState<Direccion | null>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  /** Al cerrar el formulario o quitar una dirección, el foco vuelve al título de la lista. */
  const enfocarTitulo = useRef(false)

  useEffect(() => {
    if (editando || quitando || !enfocarTitulo.current) return
    enfocarTitulo.current = false
    titulo.current?.focus()
  }, [editando, quitando])

  function cerrarFormulario() {
    enfocarTitulo.current = true
    setEditando(null)
  }

  if (editando) {
    const previa = cliente.direcciones.find((d) => d.id === editando.id)
    return (
      <FormularioDireccion
        token={token}
        inicial={editando}
        previa={previa}
        onCancelar={cerrarFormulario}
        onGuardada={(cambioLugar) => {
          setAviso(
            cambioLugar
              ? `${DIRECCIONES.guardada} ${DIRECCIONES.seVerificaraOtraVez}`
              : DIRECCIONES.guardada,
          )
          cerrarFormulario()
        }}
      />
    )
  }

  return (
    <>
      <header className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            ref={titulo}
            tabIndex={-1}
            className="font-ui text-[28px] font-bold leading-tight tracking-tight outline-none sm:text-[32px]"
          >
            {DIRECCIONES.titulo}
          </h1>
          <p className="mt-1.5 text-[15px] text-mut">{DIRECCIONES.texto}</p>
        </div>
        <Boton
          onClick={() => {
            setAviso(null)
            setEditando(borradorDireccion())
          }}
          className="w-full sm:w-auto"
        >
          {DIRECCIONES.agregar}
        </Boton>
      </header>

      <p role="status" className="mt-4 text-[15px] font-semibold text-ok empty:hidden">
        {aviso}
      </p>

      {cliente.direcciones.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-white p-6 text-center">
          <p className="text-[17px] font-semibold text-ink">{DIRECCIONES.vacio}</p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3">
          {cliente.direcciones.map((d) => (
            <li key={d.id} className="rounded-card border border-line bg-white p-5">
              <ResumenDireccion direccion={d} />
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                <Boton
                  variante="fantasma"
                  className="min-h-11 px-4"
                  aria-label={`${DIRECCIONES.editar} ${d.alias}`}
                  onClick={() => {
                    setAviso(null)
                    setEditando(borradorDireccion(d))
                  }}
                >
                  {DIRECCIONES.editar}
                </Boton>
                <Boton
                  variante="fantasma"
                  className="min-h-11 px-4 text-coral-d! hover:bg-coral-l!"
                  aria-label={`${DIRECCIONES.quitar} ${d.alias}`}
                  aria-haspopup="dialog"
                  onClick={() => {
                    setAviso(null)
                    setQuitando(d)
                  }}
                >
                  {DIRECCIONES.quitar}
                </Boton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <DialogoQuitar
        token={token}
        direccion={quitando}
        onCerrar={(quitada) => {
          setQuitando(null)
          if (!quitada) return
          setAviso(DIRECCIONES.quitada)
          // La tarjeta ya no existe: el foco pasa al título.
          enfocarTitulo.current = true
        }}
      />
    </>
  )
}

/** Confirmación antes de quitar una dirección. */
function DialogoQuitar({
  token,
  direccion,
  onCerrar,
}: {
  token: string
  direccion: Direccion | null
  onCerrar: (quitada: boolean) => void
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (direccion && !d.open) d.showModal()
    else if (!direccion && d.open) d.close()
  }, [direccion])

  async function quitar() {
    if (!direccion) return
    setEnviando(true)
    setError(null)
    const r = await repositorio().quitarDireccion(token, direccion.id)
    setEnviando(false)
    if (r.ok) return onCerrar(true)
    if (r.error.codigo === 'SESION_INVALIDA') sesionCliente.borrar()
    setError(r.error.mensaje)
  }

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="quitar-titulo"
      aria-describedby="quitar-texto"
      onClose={() => {
        setError(null)
        if (direccion) onCerrar(false)
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-card bg-white p-0 text-left font-ui text-ink shadow-float backdrop:bg-ink/50"
    >
      <div className="p-6">
        <h2 id="quitar-titulo" className="font-ui text-xl font-bold tracking-tight">
          {direccion ? DIRECCIONES.confirmarTitulo(direccion.alias) : ''}
        </h2>
        <p id="quitar-texto" className="mt-1 text-[15px] text-mut">
          {DIRECCIONES.confirmarTexto}
        </p>
        <Alerta mensaje={error} className="mt-3" />
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Boton
            variante="peligro"
            onClick={() => void quitar()}
            disabled={enviando}
            aria-busy={enviando}
          >
            {DIRECCIONES.confirmar}
          </Boton>
          <Boton
            variante="fantasma"
            onClick={() => dialogo.current?.close()}
            className="sm:order-first"
          >
            {DIRECCIONES.volver}
          </Boton>
        </div>
      </div>
    </dialog>
  )
}
