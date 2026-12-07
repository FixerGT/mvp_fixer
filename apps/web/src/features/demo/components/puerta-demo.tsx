'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { limpiarCodigo } from '@/features/acceso/model/acceso'
import { Campo, claseEntrada } from '@/features/solicitud/components/controles'
import { modoPrueba } from '@/shared/lib/rutas'
import { Boton } from '@/shared/ui/boton'
import { Logo } from '@/shared/ui/logo'
import { TEXTOS_DEMO } from '../content/textos'
import { RecorridoDemo } from './recorrido'

/**
 * /demo queda publicada, pero solo entra quien tiene el código de grabación.
 * En modo de prueba (las pruebas automáticas) se abre directo, como antes.
 */
type EstadoPuerta = 'revisando' | 'cerrada' | 'abierta'

export function PuertaDemo() {
  const t = TEXTOS_DEMO.puerta
  const abiertaDePrueba = modoPrueba()
  const [estado, setEstado] = useState<EstadoPuerta>(abiertaDePrueba ? 'abierta' : 'revisando')
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (abiertaDePrueba) return
    let vivo = true
    fetch('/api/demo/comprobar')
      .then((r) => r.json() as Promise<{ abierta?: boolean }>)
      .then((cuerpo) => {
        if (vivo) setEstado(cuerpo.abierta ? 'abierta' : 'cerrada')
      })
      .catch(() => {
        if (vivo) setEstado('cerrada')
      })
    return () => {
      vivo = false
    }
  }, [abiertaDePrueba])

  async function entrar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    setEnviando(true)
    setError(null)
    try {
      const respuesta = await fetch('/api/demo/comprobar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ codigo }),
      })
      const cuerpo = (await respuesta.json()) as { aceptado?: boolean }
      if (!cuerpo.aceptado) {
        setError(t.mal)
        return
      }
      setEstado('abierta')
    } catch {
      setError(t.mal)
    } finally {
      setEnviando(false)
    }
  }

  if (estado === 'abierta') return <RecorridoDemo cuentasDeGrabacion />

  if (estado === 'revisando') {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg px-4 font-ui text-ink">
        <p className="text-[16px] text-mut" aria-live="polite">
          {t.revisando}
        </p>
      </div>
    )
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4 font-ui text-ink">
      <main className="w-full max-w-md">
        <Logo />
        <h1 className="mt-6 font-head text-[28px] font-bold">{TEXTOS_DEMO.titulo}</h1>
        <p className="mt-2 text-[16px] text-mut">{t.texto}</p>
        <form noValidate onSubmit={(e) => void entrar(e)} className="mt-6 grid gap-5">
          <Campo id="demo-codigo" etiqueta={t.codigo} ayuda={t.ayuda} error={error ?? undefined}>
            {(p) => (
              <input
                {...p}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={codigo}
                onChange={(ev) => {
                  setCodigo(limpiarCodigo(ev.target.value))
                  if (error) setError(null)
                }}
                className={`${claseEntrada} text-center text-2xl font-bold tracking-[0.4em] tabular-nums`}
              />
            )}
          </Campo>
          <Boton type="submit" disabled={enviando} aria-busy={enviando} className="w-full">
            {enviando ? t.entrando : t.entrar}
          </Boton>
        </form>
      </main>
    </div>
  )
}
