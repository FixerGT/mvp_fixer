'use client'

import { formatoTelefono } from '@fixer/domain'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { AvisoDemo } from '@/shared/ui/aviso-demo'
import { Boton } from '@/shared/ui/boton'
import { guardarSesion } from '@/features/acceso/hooks/use-sesion'
import { rutaSiguientePara } from '@/features/acceso/lib/siguiente'

export function VistaEntrarProveedor() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-mut">Cargando…</p>}>
      <Contenido />
    </Suspense>
  )
}

function Contenido() {
  const params = useSearchParams()
  const router = useRouter()
  const siguiente = rutaSiguientePara('proveedor', params.get('siguiente'), '/proveedor')
  const [telefono, setTelefono] = useState('')
  const [codigo, setCodigo] = useState('')
  const [paso, setPaso] = useState<'telefono' | 'codigo'>('telefono')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [campoCodigo, setCampoCodigo] = useState<string | null>(null)
  const mockCodigo =
    typeof globalThis !== 'undefined'
      ? (globalThis as { __FIXER_CODIGO_PROVEEDOR?: string }).__FIXER_CODIGO_PROVEEDOR
      : undefined

  async function pedirCodigo(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    const r = await repositorio().pedirCodigoProveedor(telefono.trim())
    setEnviando(false)
    if (!r.ok) {
      setError(r.error.mensaje)
      return
    }
    setPaso('codigo')
  }

  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    setCampoCodigo(null)
    const r = await repositorio().iniciarSesionProveedor({ telefono: telefono.trim(), codigo: codigo.trim() })
    setEnviando(false)
    if (!r.ok) {
      setError(r.error.mensaje)
      if (r.error.codigo === 'DATOS_INVALIDOS' && 'campos' in r.error) {
        setCampoCodigo(r.error.campos.codigo ?? null)
      }
      return
    }
    guardarSesion({ tipo: 'proveedor', id: r.valor.id })
    router.push(siguiente)
  }

  return (
    <main className="mx-auto max-w-md px-4 py-8 font-ui">
      <h1 className="font-head text-[28px] font-bold text-ink">Mis servicios</h1>
      <p className="mt-2 text-[16px] text-mut">Entra con el teléfono que registraste con Fixer.</p>
      {process.env.NEXT_PUBLIC_FIXER_MOCK === '1' && (
        <div className="mt-4">
          <AvisoDemo />
          {mockCodigo && paso === 'codigo' && (
            <p className="mt-2 text-[14px] text-mut">
              Código de prueba: <span className="font-mono font-bold text-ink">{mockCodigo}</span>
            </p>
          )}
        </div>
      )}
      <Alerta mensaje={error} className="mt-4" />
      {paso === 'telefono' ? (
        <form onSubmit={(e) => void pedirCodigo(e)} className="mt-6 space-y-4">
          <label className="block space-y-1">
            <span className="text-[14px] font-semibold text-mut">Teléfono</span>
            <input
              required
              type="tel"
              inputMode="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="5555-0101"
              className="min-h-12 w-full rounded-control border border-line px-3 text-[16px]"
            />
          </label>
          <Boton type="submit" disabled={enviando} className="w-full">
            {enviando ? 'Enviando…' : 'Recibir código'}
          </Boton>
        </form>
      ) : (
        <form onSubmit={(e) => void entrar(e)} className="mt-6 space-y-4">
          <p className="text-[15px] text-mut">
            Enviamos un código a {formatoTelefono(telefono)}.
          </p>
          <label className="block space-y-1">
            <span className="text-[14px] font-semibold text-mut">Código de 6 dígitos</span>
            <input
              required
              inputMode="numeric"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="min-h-12 w-full rounded-control border border-line px-3 text-[16px] tracking-widest"
              aria-invalid={!!campoCodigo}
            />
            {campoCodigo && (
              <p role="alert" className="text-[14px] text-coral-d">
                {campoCodigo}
              </p>
            )}
          </label>
          <Boton type="submit" disabled={enviando} className="w-full">
            {enviando ? 'Entrando…' : 'Entrar'}
          </Boton>
          <button
            type="button"
            onClick={() => setPaso('telefono')}
            className="w-full text-[15px] font-semibold text-anil underline"
          >
            Cambiar teléfono
          </button>
        </form>
      )}
    </main>
  )
}
