'use client'

import type { AccesoVerificado } from '@fixer/data'
import type { SesionAcceso } from '@fixer/domain'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useEnCliente } from '@/shared/lib/en-cliente'
import { RUTAS } from '@/shared/lib/rutas'
import { Alerta } from '@/shared/ui/alerta'
import { Boton, claseBoton } from '@/shared/ui/boton'
import { ENTRADAS, SESION_ABIERTA, SIN_CUENTA, YA_TENIAS_CUENTA } from '../content/textos'
import { guardarSesion, sesionDesdeAcceso, useSesion } from '../hooks/use-sesion'
import { useSalir } from '../hooks/use-salir'
import { rutaSiguientePara } from '../lib/siguiente'
import { AltaCliente } from './alta-cliente'
import { dejarAvisoEntrada } from './aviso-entrada'
import { EntrarConCodigo, claseTitulo } from './entrar-con-codigo'

type Alta = Extract<AccesoVerificado, { resultado: 'alta' }>

/** `ingresar`: ya tengo cuenta. `crear`: soy nuevo. Cada ruta tiene sus textos fijos. */
export type ModoEntrada = 'ingresar' | 'crear'

/**
 * Entrada del cliente, en dos rutas separadas (`/ingresar` y `/crear-cuenta`) con el mismo
 * mecanismo: teléfono → código. Lo que pasa después depende de la cuenta, no de lo que se eligió:
 * - `/ingresar` sin cuenta: «Aún no tienes cuenta con este número» y se crea con el mismo permiso
 *   de alta, sin otro código.
 * - `/crear-cuenta` con cuenta: entra y, al llegar, «Ya tenías cuenta: te llevamos a Mi hogar».
 * Nunca se dice si un número tiene cuenta antes de verificarlo.
 */
export function FlujoCliente({ modo }: { modo: ModoEntrada }) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-mut">Cargando…</p>}>
      <ConSesion modo={modo} />
    </Suspense>
  )
}

function ConSesion({ modo }: { modo: ModoEntrada }) {
  const params = useSearchParams()
  const sesion = useSesion()
  const enCliente = useEnCliente()
  // Cambia en cada entrada nueva (enlace, push o replace) y se conserva con Atrás/Adelante:
  // al volver a entrar, el formulario arranca de cero; con Atrás, sigue donde iba.
  const { bfcacheId } = useRouter()
  const [entrando, setEntrando] = useState(false)
  const [amplio, setAmplio] = useState(false)

  // Si la pantalla se oculta (Next la guarda para volver con Atrás), ya no está entrando.
  useLayoutEffect(() => () => setEntrando(false), [])

  const pedido = params.get('siguiente')
  const destinos = {
    // Con cuenta: a donde iba o a Mi hogar.
    sesion: rutaSiguientePara('cliente', pedido, RUTAS.miHogar),
    // Cuenta nueva: a donde iba o a pedir su primera limpieza.
    alta: rutaSiguientePara('cliente', pedido, RUTAS.solicitar),
  }

  return (
    <main
      className={`mx-auto w-full px-4 pt-8 pb-16 font-ui md:px-8 md:pt-12 ${amplio ? 'max-w-5xl' : 'max-w-lg'}`}
    >
      {enCliente && sesion?.tipo === 'cliente' ? (
        entrando ? (
          <p role="status" className="py-8 text-center text-mut">
            Entrando…
          </p>
        ) : (
          <SesionAbierta />
        )
      ) : (
        <Pasos
          key={bfcacheId}
          modo={modo}
          destinos={destinos}
          alEntrar={() => setEntrando(true)}
          alAncho={setAmplio}
        />
      )}

      <p className="mt-10 text-center text-[14px] text-mut">
        ¿Quieres trabajar con Fixer?{' '}
        <Link href={RUTAS.trabaja} className="font-bold text-anil underline underline-offset-4">
          Postúlate
        </Link>
      </p>
    </main>
  )
}

function Pasos({
  modo,
  destinos,
  alEntrar,
  alAncho,
}: {
  modo: ModoEntrada
  destinos: { sesion: string; alta: string }
  alEntrar: () => void
  alAncho: (amplio: boolean) => void
}) {
  const router = useRouter()
  const [alta, setAlta] = useState<Alta | null>(null)
  // `/ingresar` primero avisa que no hay cuenta; `/crear-cuenta` pasa directo a los datos.
  const [creando, setCreando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  // Al volver a pedir el teléfono, el formulario arranca de cero.
  const [intento, setIntento] = useState(0)

  function reiniciar(mensaje: string | null) {
    setAlta(null)
    setCreando(false)
    setAviso(mensaje)
    setIntento((n) => n + 1)
  }

  /** `/crear-cuenta` con un número que ya tenía cuenta: entra y se lo dice al llegar. */
  function yaTeniaCuenta(sesion: SesionAcceso) {
    alEntrar()
    guardarSesion(sesionDesdeAcceso(sesion))
    dejarAvisoEntrada(destinos.sesion === RUTAS.miHogar ? YA_TENIAS_CUENTA.aMiHogar : YA_TENIAS_CUENTA.aOtraPantalla)
    router.replace(destinos.sesion)
  }

  if (alta && (modo === 'crear' || creando)) {
    return (
      <AltaCliente
        permisoAlta={alta.permisoAlta}
        siguiente={destinos.alta}
        alVencer={reiniciar}
        alEntrar={alEntrar}
        alAncho={alAncho}
      />
    )
  }

  if (alta) {
    return <SinCuenta alCrear={() => setCreando(true)} alCambiarNumero={() => reiniciar(null)} />
  }

  return (
    <>
      <Alerta mensaje={aviso} className={aviso ? 'mb-6' : undefined} />
      <EntrarConCodigo
        key={intento}
        tipo="cliente"
        textos={ENTRADAS[modo === 'crear' ? 'cliente-nuevo' : 'cliente']}
        siguiente={destinos.sesion}
        alEntrar={alEntrar}
        alSesion={modo === 'crear' ? yaTeniaCuenta : undefined}
        alAlta={(a) => {
          setAviso(null)
          setAlta(a)
        }}
      />
    </>
  )
}

/** `/ingresar`: el teléfono ya está verificado, pero no tiene cuenta. */
function SinCuenta({ alCrear, alCambiarNumero }: { alCrear: () => void; alCambiarNumero: () => void }) {
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    titulo.current?.focus()
  }, [])
  return (
    <>
      <h1 ref={titulo} tabIndex={-1} className={claseTitulo}>
        {SIN_CUENTA.titulo}
      </h1>
      <p className="mt-2 text-[17px] text-mut">{SIN_CUENTA.texto}</p>
      <div className="mt-7 grid gap-3">
        <Boton onClick={alCrear} className="w-full">
          {SIN_CUENTA.crear}
        </Boton>
        <Boton variante="fantasma" onClick={alCambiarNumero} className="w-full">
          {SIN_CUENTA.otroNumero}
        </Boton>
      </div>
    </>
  )
}

/** Ya hay sesión de cliente (p. ej. al volver con Atrás después de entrar). */
function SesionAbierta() {
  const salir = useSalir(usePathname())
  return (
    <>
      <h1 className={claseTitulo}>{SESION_ABIERTA.titulo}</h1>
      <p className="mt-2 text-[17px] text-mut">{SESION_ABIERTA.texto}</p>
      <div className="mt-7 grid gap-3">
        <Link href={RUTAS.miHogar} className={claseBoton('principal', 'w-full')}>
          {SESION_ABIERTA.ir}
        </Link>
        <Boton variante="fantasma" onClick={() => void salir()} className="w-full">
          {SESION_ABIERTA.salir}
        </Boton>
      </div>
    </>
  )
}
