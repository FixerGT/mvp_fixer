'use client'

import { nombreClienteSchema } from '@fixer/domain'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  FormularioHogar,
  erroresDeParte,
  erroresHogar,
  erroresHogarDesdeCampos,
  hogarVacio,
  primerCampoConError,
  pasoCasaDeCampo,
  type BorradorHogar,
  type ErroresHogar,
  type ParteHogar,
} from '@/features/hogar/components/formulario-hogar'
import { Campo, claseEntrada } from '@/features/solicitud/components/controles'
import { repositorio } from '@/shared/lib/repositorio'
import { Boton } from '@/shared/ui/boton'
import { ALTA } from '../content/textos'
import { guardarSesion, sesionDesdeAcceso } from '../hooks/use-sesion'
import { mensajeAcceso } from '../model/acceso'
import { claseTitulo } from './entrar-con-codigo'

type Paso = 'nombre' | ParteHogar

const PASOS_CASA: ParteHogar[] = ['como', 'donde', 'entrada']

const TEXTOS: Record<ParteHogar, { titulo: string; texto: string; consejo: string }> = {
  como: { titulo: ALTA.comoTitulo, texto: ALTA.comoTexto, consejo: ALTA.comoConsejo },
  donde: { titulo: ALTA.dondeTitulo, texto: ALTA.dondeTexto, consejo: ALTA.dondeConsejo },
  entrada: { titulo: ALTA.entradaTitulo, texto: ALTA.entradaTexto, consejo: ALTA.entradaConsejo },
}

/**
 * Alta del cliente nuevo, en el mismo hilo que el código: nombre y primera casa.
 * El teléfono ya está verificado; viaja en el permiso de alta, no se vuelve a pedir.
 * La casa va en tres pasos cortos para no pedir la calle antes del nombre.
 */
export function AltaCliente({
  permisoAlta,
  siguiente,
  alVencer,
  alEntrar,
  alAncho,
}: {
  permisoAlta: string
  siguiente: string
  /** El permiso venció: vuelve a pedir el teléfono. */
  alVencer: (mensaje: string) => void
  /** Justo antes de guardar la sesión y salir de la pantalla. */
  alEntrar?: () => void
  /** La casa usa el ancho de escritorio; el nombre, la columna corta. */
  alAncho?: (amplio: boolean) => void
}) {
  const router = useRouter()
  const [paso, setPaso] = useState<Paso>('nombre')
  const [nombre, setNombre] = useState('')
  const [hogar, setHogar] = useState<BorradorHogar>(hogarVacio)
  const [error, setError] = useState<string | null>(null)
  const [errores, setErrores] = useState<ErroresHogar>({})
  const [enviando, setEnviando] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titulo.current?.focus()
  }, [paso])

  useEffect(() => {
    alAncho?.(paso !== 'nombre')
    return () => alAncho?.(false)
  }, [paso, alAncho])

  function limpiarAvisos() {
    setError(null)
    setErrores({})
  }

  function seguirConCasa(e: FormEvent) {
    e.preventDefault()
    const p = nombreClienteSchema.safeParse(nombre)
    if (!p.success) return setError(p.error.issues[0]?.message ?? null)
    limpiarAvisos()
    setPaso('como')
  }

  function seguirPaso(e: FormEvent) {
    e.preventDefault()
    if (paso === 'nombre') return
    const delPaso = erroresDeParte(hogar, paso)
    if (primerCampoConError(delPaso)) {
      setErrores(delPaso)
      setError(null)
      return
    }
    limpiarAvisos()
    const i = PASOS_CASA.indexOf(paso)
    const siguientePaso = PASOS_CASA[i + 1]
    if (siguientePaso) setPaso(siguientePaso)
  }

  function atras() {
    limpiarAvisos()
    if (paso === 'como') setPaso('nombre')
    else if (paso === 'donde') setPaso('como')
    else if (paso === 'entrada') setPaso('donde')
  }

  async function crear() {
    const mapa = erroresHogar(hogar)
    const primero = primerCampoConError(mapa)
    if (primero) {
      setErrores(mapa)
      setError(null)
      setPaso(pasoCasaDeCampo(primero))
      return
    }
    setEnviando(true)
    limpiarAvisos()
    const r = await repositorio().crearCuentaCliente({ permisoAlta, nombre, primerHogar: hogar })
    if (!r.ok) {
      setEnviando(false)
      if (r.error.codigo === 'ALTA_VENCIDA') return alVencer(r.error.mensaje)
      if (r.error.codigo === 'DATOS_INVALIDOS') {
        const delServidor = erroresHogarDesdeCampos(r.error.campos)
        const campo = primerCampoConError(delServidor)
        if (campo) {
          setErrores(delServidor)
          setPaso(pasoCasaDeCampo(campo))
          return
        }
        if (r.error.campos.nombre) return setError(r.error.campos.nombre)
      }
      return setError(mensajeAcceso(r.error, 'alta'))
    }
    alEntrar?.()
    guardarSesion(sesionDesdeAcceso(r.valor.sesion))
    router.replace(siguiente)
  }

  if (paso === 'nombre') {
    return (
      <>
        <h1 ref={titulo} tabIndex={-1} className={claseTitulo}>
          {ALTA.nombreTitulo}
        </h1>
        <p className="mt-2 text-[17px] text-mut">{ALTA.nombreTexto}</p>
        <form noValidate onSubmit={seguirConCasa} className="mt-7 grid gap-5">
          <Campo id="alta-nombre" etiqueta={ALTA.nombre} error={error ?? undefined}>
            {(p) => (
              <input
                {...p}
                autoComplete="name"
                value={nombre}
                onChange={(e) => {
                  setNombre(e.target.value)
                  if (error) setError(null)
                }}
                className={claseEntrada}
              />
            )}
          </Campo>
          <Boton type="submit" className="w-full">
            {ALTA.continuar}
          </Boton>
        </form>
      </>
    )
  }

  const textos = TEXTOS[paso]
  const ultimo = paso === 'entrada'

  return (
    <>
      <h1 ref={titulo} tabIndex={-1} className={claseTitulo}>
        {textos.titulo}
      </h1>
      <p className="mt-2 text-[17px] text-mut">{textos.texto}</p>
      <form noValidate onSubmit={ultimo ? (e) => { e.preventDefault(); void crear() } : seguirPaso} className="mt-6 space-y-6">
        <FormularioHogar
          valor={hogar}
          onChange={(v) => {
            setHogar(v)
            if (primerCampoConError(errores) || error) limpiarAvisos()
          }}
          error={error}
          errores={errores}
          parte={paso}
          consejo={textos.consejo}
          mostrarVistaPrevia
        />
        <div className="flex flex-col gap-3 sm:flex-row">
          <Boton type="button" variante="secundario" onClick={atras}>
            {ALTA.atras}
          </Boton>
          <Boton type="submit" disabled={enviando} aria-busy={enviando} className="flex-1">
            {ultimo ? (enviando ? ALTA.creando : ALTA.crear) : ALTA.continuar}
          </Boton>
        </div>
      </form>
    </>
  )
}
