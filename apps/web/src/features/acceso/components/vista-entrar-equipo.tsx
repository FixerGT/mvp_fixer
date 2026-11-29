'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { cerrarSesion, guardarSesion } from '../hooks/use-sesion'
import { rutaSiguientePara } from '../lib/siguiente'

export function VistaEntrarEquipo() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-mut">Cargando…</p>}>
      <Contenido />
    </Suspense>
  )
}

function Contenido() {
  const params = useSearchParams()
  const siguiente = rutaSiguientePara('equipo', params.get('siguiente'), '/panel/resumen')

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:py-12">
      <h1 className="font-head text-[28px] font-bold text-ink">Entrar al panel</h1>
      <p className="mt-2 text-[15px] text-mut">Solo para quien trabaja en Fixer.</p>
      <FormularioEquipo siguiente={siguiente} />
    </main>
  )
}

function FormularioEquipo({ siguiente }: { siguiente: string }) {
  const router = useRouter()
  const usuarios = useConsulta('usuarios-equipo', (r) => r.listarUsuarios())
  const opciones = usuarios?.filter((u) => u.activo) ?? []
  const [usuarioId, setUsuarioId] = useState('')
  const idEfectivo = opciones.some((u) => u.id === usuarioId) ? usuarioId : (opciones[0]?.id ?? '')
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [campos, setCampos] = useState<Record<string, string>>({})

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    setCampos({})
    const r = await repositorio().iniciarSesionEquipo(idEfectivo, pin)
    setEnviando(false)
    if (!r.ok) {
      setError(r.error.mensaje)
      if (r.error.codigo === 'DATOS_INVALIDOS' && 'campos' in r.error) {
        setCampos(r.error.campos)
        if ('pin' in r.error.campos) {
          document.getElementById('equipo-pin')?.focus()
        }
      }
      return
    }
    guardarSesion({ tipo: 'equipo', id: idEfectivo })
    router.push(siguiente)
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <Alerta mensaje={error} />
      <Campo label="¿Quién eres?" id="equipo-usuario">
        <select
          id="equipo-usuario"
          value={idEfectivo}
          onChange={(e) => setUsuarioId(e.target.value)}
          className={claseInput}
        >
          {opciones.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre} · {u.rol === 'admin' ? 'admin' : 'agente'}
            </option>
          ))}
        </select>
      </Campo>
      <Campo label="PIN" id="equipo-pin" error={campos.pin}>
        <input
          id="equipo-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          aria-invalid={campos.pin ? true : undefined}
          className={claseInput}
        />
      </Campo>
      <Boton type="submit" disabled={enviando || !idEfectivo} className="w-full">
        {enviando ? 'Entrando…' : 'Entrar al panel'}
      </Boton>
    </form>
  )
}

const claseInput =
  'min-h-12 w-full rounded-control border border-line bg-white px-3 text-[15px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-anil'

function Campo({
  label,
  id,
  error,
  children,
}: {
  label: string
  id: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[12.5px] font-semibold text-mut">
        {label}
      </label>
      {children}
      {error && (
        <p className="text-[13px] text-coral-d" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}