'use client'

import type { Actor } from '@fixer/domain'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { cerrarSesionHacia } from '@/features/acceso/hooks/use-sesion'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { PRIVACIDAD } from '../content/textos'

/** Descargar los datos del titular y borrar la cuenta. Solo para clientes con sesión. */
export function PrivacidadCuenta({ actor }: { actor: Actor }) {
  const router = useRouter()
  const [descargando, setDescargando] = useState(false)
  const [errorDescarga, setErrorDescarga] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null)

  async function descargar() {
    setDescargando(true)
    setErrorDescarga(false)
    const r = await repositorio().exportarMisDatos(actor)
    setDescargando(false)
    if (!r.ok) {
      setErrorDescarga(true)
      return
    }
    const blob = new Blob([JSON.stringify(r.valor, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'mis-datos-fixer.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function borrar() {
    setBorrando(true)
    setErrorBorrar(null)
    const r = await repositorio().borrarMiCuenta(actor)
    if (!r.ok) {
      setBorrando(false)
      setErrorBorrar(r.error.mensaje || PRIVACIDAD.borrarError)
      return
    }
    cerrarSesionHacia('/', (ruta) => router.replace(ruta))
  }

  return (
    <section aria-labelledby="titulo-privacidad" className="mt-4 rounded-card border border-line bg-white p-5">
      <h2 id="titulo-privacidad" className="font-ui text-lg font-bold">
        {PRIVACIDAD.titulo}
      </h2>
      <p className="mt-2 text-[15px] text-mut">{PRIVACIDAD.descargaTexto}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Boton variante="secundario" onClick={descargar} disabled={descargando}>
          {descargando ? PRIVACIDAD.descargando : PRIVACIDAD.descargar}
        </Boton>
        <Boton variante="peligro" onClick={() => setConfirmando(true)}>
          {PRIVACIDAD.borrar}
        </Boton>
      </div>
      <Alerta className="mt-3" mensaje={errorDescarga ? PRIVACIDAD.descargaError : null} />
      <Dialogo
        abierto={confirmando}
        alCerrar={() => {
          if (!borrando) setConfirmando(false)
        }}
        titulo={PRIVACIDAD.borrarTitulo}
        descripcion={PRIVACIDAD.borrarTexto}
      >
        <Alerta className="mb-3" mensaje={errorBorrar} />
        <div className="flex flex-wrap gap-3">
          <Boton variante="peligro" onClick={borrar} disabled={borrando}>
            {borrando ? PRIVACIDAD.borrando : PRIVACIDAD.confirmar}
          </Boton>
          <Boton variante="fantasma" onClick={() => setConfirmando(false)} disabled={borrando}>
            {PRIVACIDAD.cancelar}
          </Boton>
        </div>
      </Dialogo>
    </section>
  )
}
