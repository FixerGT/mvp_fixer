'use client'

import type { Actor } from '@fixer/domain'
import { useState, type FormEvent } from 'react'
import { Campo, claseEntrada } from '@/features/solicitud/components/controles'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton, claseBoton } from '@/shared/ui/boton'
import { SEGUNDO_PASO } from '../content/textos'

/** Activar el segundo paso al entrar: una app de autenticación (TOTP). Solo el equipo. */
export function SegundoPaso({ actor, alActivar }: { actor: Actor; alActivar?: () => void }) {
  const estado = useConsulta(`segundo-paso:${actor.id}`, async (r) => {
    const e = await r.estadoSegundoPaso(actor)
    return e.ok ? e.valor : null
  })
  const [clave, setClave] = useState<{ secreto: string; otpauth: string } | null>(null)
  const [codigo, setCodigo] = useState('')
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activado, setActivado] = useState(false)

  async function iniciar() {
    setTrabajando(true)
    setError(null)
    const r = await repositorio().iniciarSegundoPaso(actor)
    setTrabajando(false)
    if (!r.ok) return setError(SEGUNDO_PASO.error)
    setClave(r.valor)
  }

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    setTrabajando(true)
    setError(null)
    const r = await repositorio().confirmarSegundoPaso(actor, codigo)
    setTrabajando(false)
    if (!r.ok) {
      setError(r.error.codigo === 'DATOS_INVALIDOS' ? (r.error.campos.codigo ?? r.error.mensaje) : SEGUNDO_PASO.error)
      return
    }
    setActivado(true)
    setClave(null)
    alActivar?.()
  }

  const activo = activado || estado?.activo === true

  return (
    <section aria-labelledby="titulo-segundo-paso" className="mt-6 rounded-card border border-line bg-white p-5">
      <h2 id="titulo-segundo-paso" className="font-ui text-lg font-bold">
        {SEGUNDO_PASO.titulo}
      </h2>
      <p className="mt-2 text-[15px] text-mut">{SEGUNDO_PASO.texto}</p>
      {activo ? (
        <p role="status" className="mt-3 text-[15px] font-semibold text-ok">
          {SEGUNDO_PASO.activo}
        </p>
      ) : clave ? (
        <form noValidate onSubmit={confirmar} className="mt-4 grid gap-4">
          <p className="text-[15px] text-ink">{SEGUNDO_PASO.paso1}</p>
          <p className="text-sm font-semibold text-mut">
            {SEGUNDO_PASO.clave}:{' '}
            <span data-testid="clave-segundo-paso" className="break-all font-mono text-base text-ink">
              {clave.secreto}
            </span>
          </p>
          <a href={clave.otpauth} className={claseBoton('secundario', 'w-full sm:w-auto')}>
            {SEGUNDO_PASO.abrirApp}
          </a>
          <p className="text-[15px] text-ink">{SEGUNDO_PASO.paso2}</p>
          <Campo id="segundo-paso-codigo" etiqueta={SEGUNDO_PASO.codigo} error={error ?? undefined}>
            {(p) => (
              <input
                {...p}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${claseEntrada} text-center text-2xl font-bold tracking-[0.4em] tabular-nums`}
              />
            )}
          </Campo>
          <Boton type="submit" disabled={trabajando || codigo.length !== 6} className="w-full">
            {trabajando ? SEGUNDO_PASO.confirmando : SEGUNDO_PASO.confirmar}
          </Boton>
        </form>
      ) : (
        <>
          <div className="mt-4">
            <Boton variante="secundario" onClick={iniciar} disabled={trabajando || estado === undefined}>
              {trabajando ? SEGUNDO_PASO.preparando : SEGUNDO_PASO.activar}
            </Boton>
          </div>
          <Alerta className="mt-3" mensaje={error} />
        </>
      )}
    </section>
  )
}
