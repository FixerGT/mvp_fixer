'use client'

import { nombreClienteSchema } from '@fixer/domain'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  FormularioHogar,
  hogarVacio,
  validarBorradorHogar,
  type BorradorHogar,
} from '@/features/hogar/components/formulario-hogar'
import { Campo, claseEntrada } from '@/features/solicitud/components/controles'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { ALTA } from '../content/textos'
import { guardarSesion, sesionDesdeAcceso } from '../hooks/use-sesion'
import { mensajeAcceso } from '../model/acceso'
import { claseTitulo } from './entrar-con-codigo'

/**
 * Alta del cliente nuevo, en el mismo hilo que el código: nombre y primera casa.
 * El teléfono ya está verificado; viaja en el permiso de alta, no se vuelve a pedir.
 */
export function AltaCliente({
  permisoAlta,
  siguiente,
  alVencer,
  alEntrar,
}: {
  permisoAlta: string
  siguiente: string
  /** El permiso venció: vuelve a pedir el teléfono. */
  alVencer: (mensaje: string) => void
  /** Justo antes de guardar la sesión y salir de la pantalla. */
  alEntrar?: () => void
}) {
  const router = useRouter()
  const [paso, setPaso] = useState<'nombre' | 'casa'>('nombre')
  const [nombre, setNombre] = useState('')
  const [hogar, setHogar] = useState<BorradorHogar>(hogarVacio)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titulo.current?.focus()
  }, [paso])

  function seguirConCasa(e: FormEvent) {
    e.preventDefault()
    const p = nombreClienteSchema.safeParse(nombre)
    if (!p.success) return setError(p.error.issues[0]?.message ?? null)
    setError(null)
    setPaso('casa')
  }

  async function crear() {
    const errHogar = validarBorradorHogar(hogar)
    if (errHogar) return setError(errHogar)
    setEnviando(true)
    setError(null)
    const r = await repositorio().crearCuentaCliente({ permisoAlta, nombre, primerHogar: hogar })
    if (!r.ok) {
      setEnviando(false)
      if (r.error.codigo === 'ALTA_VENCIDA') return alVencer(r.error.mensaje)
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

  return (
    <>
      <h1 ref={titulo} tabIndex={-1} className={claseTitulo}>
        {ALTA.casaTitulo}
      </h1>
      <p className="mt-2 text-[17px] text-mut">{ALTA.casaTexto}</p>
      <div className="mt-6 space-y-6">
        <Alerta mensaje={error} />
        <FormularioHogar valor={hogar} onChange={setHogar} error={error} mostrarVistaPrevia />
        <div className="flex flex-col gap-3 sm:flex-row">
          <Boton type="button" variante="secundario" onClick={() => setPaso('nombre')}>
            {ALTA.atras}
          </Boton>
          <Boton
            type="button"
            disabled={enviando}
            aria-busy={enviando}
            onClick={() => void crear()}
            className="flex-1"
          >
            {enviando ? ALTA.creando : ALTA.crear}
          </Boton>
        </div>
      </div>
    </>
  )
}
