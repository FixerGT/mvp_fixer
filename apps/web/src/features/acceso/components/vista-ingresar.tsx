'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { Alerta } from '@/shared/ui/alerta'
import { ENTRADAS } from '../content/textos'
import { rutaSiguientePara } from '../lib/siguiente'
import { AltaCliente } from './alta-cliente'
import { EntrarConCodigo } from './entrar-con-codigo'

/** `/ingresar`: teléfono → código. Si el teléfono no tiene cuenta, sigue el alta (nombre + casa). */
export function VistaIngresar() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-mut">Cargando…</p>}>
      <Contenido />
    </Suspense>
  )
}

function Contenido() {
  const params = useSearchParams()
  const modoCrear = params.get('modo') === 'crear'
  const siguiente = rutaSiguientePara(
    'cliente',
    params.get('siguiente'),
    modoCrear ? '/solicitar' : '/mi-hogar',
  )
  // Una cuenta nueva va a pedir su primera limpieza, salvo que viniera de otra pantalla.
  const siguienteAlta = rutaSiguientePara('cliente', params.get('siguiente'), '/solicitar')
  const [permisoAlta, setPermisoAlta] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  // Al volver a pedir el teléfono, el formulario arranca de cero.
  const [intento, setIntento] = useState(0)

  return (
    <main className="mx-auto w-full max-w-lg px-4 pt-8 pb-16 font-ui md:pt-12">
      {permisoAlta ? (
        <AltaCliente
          permisoAlta={permisoAlta}
          siguiente={siguienteAlta}
          alVencer={(mensaje) => {
            setPermisoAlta(null)
            setAviso(mensaje)
            setIntento((n) => n + 1)
          }}
        />
      ) : (
        <>
          <Alerta mensaje={aviso} className={aviso ? 'mb-6' : undefined} />
          <EntrarConCodigo
            key={intento}
            tipo="cliente"
            textos={ENTRADAS[modoCrear ? 'cliente-nuevo' : 'cliente']}
            siguiente={siguiente}
            alAlta={(alta) => {
              setAviso(null)
              setPermisoAlta(alta.permisoAlta)
            }}
          />
        </>
      )}

      <p className="mt-10 text-center text-[14px] text-mut">
        ¿Quieres trabajar con Fixer?{' '}
        <Link href="/trabaja" className="font-bold text-anil underline underline-offset-4">
          Postúlate
        </Link>
      </p>
    </main>
  )
}
