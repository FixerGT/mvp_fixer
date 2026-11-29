'use client'

import type { Direccion } from '@fixer/domain'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CamposLugar } from '@/features/solicitud/components/campos-lugar'
import { Campo, claseEntrada } from '@/features/solicitud/components/controles'
import { idCampo, mensajesDeError, type Errores } from '@/features/solicitud/model/borrador'
import { repositorio } from '@/shared/lib/repositorio'
import { sesionCliente } from '@/shared/lib/sesion'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { DIRECCIONES } from '../content/textos'
import {
  aDireccionInput,
  cambiaElLugar,
  validarDireccion,
  type DireccionBorrador,
} from '../model/direccion'

/** Agregar o editar una dirección guardada. */
export function FormularioDireccion({
  token,
  inicial,
  previa,
  onCancelar,
  onGuardada,
}: {
  token: string
  inicial: DireccionBorrador
  /** La dirección tal como está guardada, si se está editando. */
  previa: Direccion | undefined
  onCancelar: () => void
  /** `cambioLugar`: se editó el lugar de una dirección verificada (se verifica otra vez). */
  onGuardada: (cambioLugar: boolean) => void
}) {
  const [b, setB] = useState(inicial)
  const [errores, setErrores] = useState<Errores>({})
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const enfocar = useRef<string | null>(null)

  useEffect(() => {
    titulo.current?.focus()
    window.scrollTo({ top: 0 })
  }, [])

  useEffect(() => {
    if (!enfocar.current) return
    const el = document.getElementById(enfocar.current)
    enfocar.current = null
    el?.focus()
    el?.scrollIntoView({ block: 'center' })
  }, [errores])

  const pierdeVerificacion = Boolean(previa?.verificacion) && previa && cambiaElLugar(previa, b)

  function actualizar(cambio: (x: DireccionBorrador) => DireccionBorrador) {
    const nuevo = cambio(b)
    setB(nuevo)
    if (Object.keys(errores).length > 0) {
      const ahora = validarDireccion(nuevo)
      setErrores(Object.fromEntries(Object.entries(ahora).filter(([k]) => k in errores)))
    }
  }

  function mostrarErrores(e: Errores) {
    const primero = Object.keys(e)[0]
    enfocar.current = primero ? idCampo(primero) : null
    setErrores(e)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const v = validarDireccion(b)
    if (Object.keys(v).length > 0) return mostrarErrores(v)
    setEnviando(true)
    setError(null)
    const r = await repositorio().guardarDireccion(token, aDireccionInput(b))
    setEnviando(false)
    if (r.ok) return onGuardada(Boolean(pierdeVerificacion))
    if (r.error.codigo === 'SESION_INVALIDA') sesionCliente.borrar()
    setError(r.error.mensaje)
    if (r.error.codigo === 'DATOS_INVALIDOS') {
      mostrarErrores(
        mensajesDeError(
          Object.entries(r.error.campos).map(([k, message]) => ({ path: k.split('.'), message })),
        ),
      )
    }
  }

  return (
    <form noValidate onSubmit={guardar} className="mt-7 grid gap-4">
      <div>
        <h1
          ref={titulo}
          tabIndex={-1}
          className="font-ui text-[28px] font-bold leading-tight tracking-tight outline-none sm:text-[32px]"
        >
          {previa ? DIRECCIONES.editando(previa.alias) : DIRECCIONES.nueva}
        </h1>
        {previa?.verificacion && (
          <p className="mt-1.5 text-[15px] text-mut">{DIRECCIONES.avisoVerificar}</p>
        )}
      </div>

      <section
        aria-labelledby="titulo-alias"
        className="grid gap-5 rounded-card border border-line bg-white p-5"
      >
        <h2 id="titulo-alias" className="sr-only">
          {DIRECCIONES.alias}
        </h2>
        <Campo
          id={idCampo('alias')}
          etiqueta={DIRECCIONES.alias}
          ayuda={DIRECCIONES.aliasAyuda}
          error={errores.alias}
        >
          {(p) => (
            <input
              {...p}
              type="text"
              value={b.alias}
              onChange={(e) => actualizar((x) => ({ ...x, alias: e.target.value }))}
              maxLength={40}
              className={claseEntrada}
            />
          )}
        </Campo>
      </section>

      <CamposLugar valor={b} errores={errores} actualizar={actualizar} />

      {pierdeVerificacion && (
        <p
          role="status"
          className="rounded-control border border-sol/60 bg-sol-l px-4 py-3 text-[15px] font-medium text-sol-d"
        >
          {DIRECCIONES.seVerificaraOtraVez}
        </p>
      )}

      <Alerta mensaje={error} />

      <div className="grid gap-2 sm:grid-cols-2">
        <Boton type="submit" disabled={enviando} aria-busy={enviando}>
          {enviando ? DIRECCIONES.guardando : DIRECCIONES.guardar}
        </Boton>
        <Boton variante="fantasma" onClick={onCancelar} className="sm:order-first">
          {DIRECCIONES.cancelar}
        </Boton>
      </div>
    </form>
  )
}
