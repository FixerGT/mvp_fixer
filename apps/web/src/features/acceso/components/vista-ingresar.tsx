'use client'

import { formatoTelefono } from '@fixer/domain'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { cerrarSesion, guardarSesion } from '../hooks/use-sesion'
import { rutaSiguientePara } from '../lib/siguiente'

export function VistaIngresar() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-mut">Cargando…</p>}>
      <Contenido />
    </Suspense>
  )
}

function Contenido() {
  const params = useSearchParams()
  const router = useRouter()
  const siguiente = rutaSiguientePara('cliente', params.get('siguiente'), '/mi-hogar')
  const modoCrear = params.get('modo') === 'crear'
  const pestaña: 'entrar' | 'crear' = modoCrear ? 'crear' : 'entrar'

  function irPestaña(id: 'entrar' | 'crear') {
    const q = new URLSearchParams(params.toString())
    if (id === 'crear') q.set('modo', 'crear')
    else q.delete('modo')
    router.replace(`/ingresar?${q.toString()}`, { scroll: false })
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:py-12">
      <h1 className="font-head text-[28px] font-bold text-ink">Ingresar</h1>

      <FormularioCliente pestaña={pestaña} onPestaña={irPestaña} siguiente={siguiente} />

      <p className="mt-10 text-center text-[14px] text-mut">
        ¿Quieres trabajar con Fixer?{' '}
        <Link href="/trabaja" className="font-bold text-anil underline underline-offset-4">
          Postúlate
        </Link>
      </p>
    </main>
  )
}

function FormularioCliente({
  pestaña,
  onPestaña,
  siguiente,
}: {
  pestaña: 'entrar' | 'crear'
  onPestaña: (p: 'entrar' | 'crear') => void
  siguiente: string
}) {
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [campos, setCampos] = useState<Record<string, string>>({})

  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [identificador, setIdentificador] = useState('')

  async function onCrear(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    setCampos({})
    const r = await repositorio().crearCuentaCliente({
      nombre,
      telefono,
      correo: correo.trim() ? correo.trim() : null,
      contrasena,
      primerHogar: {
        alias: 'Mi hogar',
        tipo: 'casa',
        habitaciones: 2,
        banos: 1,
        niveles: 1,
        mascotas: false,
        ubicacion: { municipioId: 'guatemala', zona: null },
        privado: {
          direccion: 'Por completar en Mi hogar',
          referencias: '',
          acceso: { tipo: 'directo', instrucciones: '' },
          coordenadas: null,
          personasDeConfianza: [],
        },
      },
    })
    setEnviando(false)
    if (!r.ok) {
      setError(r.error.mensaje)
      if (r.error.codigo === 'DATOS_INVALIDOS' && 'campos' in r.error) setCampos(r.error.campos)
      return
    }
    guardarSesion({ tipo: 'cliente', id: r.valor.id })
    router.push(siguiente)
  }

  async function onEntrar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    setCampos({})
    const esCorreo = identificador.includes('@')
    const r = await repositorio().iniciarSesionCliente({
      telefono: esCorreo ? undefined : identificador,
      correo: esCorreo ? identificador : undefined,
      contrasena,
    })
    setEnviando(false)
    if (!r.ok) {
      setError(r.error.mensaje)
      if (r.error.codigo === 'DATOS_INVALIDOS' && 'campos' in r.error) setCampos(r.error.campos)
      return
    }
    guardarSesion({ tipo: 'cliente', id: r.valor.id })
    router.push(siguiente)
  }

  return (
    <div className="mt-6 space-y-4">
      <div role="tablist" aria-label="Iniciar sesión o crear cuenta" className="flex gap-2">
        {(
          [
            ['entrar', 'Iniciar sesión'],
            ['crear', 'Crear cuenta'],
          ] as const
        ).map(([id, etiqueta]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={pestaña === id}
            onClick={() => onPestaña(id)}
            className={`min-h-10 rounded-full px-4 text-[13px] font-semibold ${
              pestaña === id ? 'bg-anil text-white' : 'bg-soft text-mut'
            }`}
          >
            {etiqueta}
          </button>
        ))}
      </div>

      <Alerta mensaje={error} />

      {pestaña === 'crear' ? (
        <form onSubmit={onCrear} className="space-y-4">
          <Campo label="Nombre" id="crear-nombre" error={campos.nombre}>
            <input
              id="crear-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              autoComplete="name"
              className={claseInput}
            />
          </Campo>
          <Campo label="Teléfono" id="crear-tel" error={campos.telefono}>
            <input
              id="crear-tel"
              inputMode="numeric"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              autoComplete="tel"
              placeholder={formatoTelefono('55555555')}
              className={claseInput}
            />
          </Campo>
          <Campo label="Correo (opcional)" id="crear-correo" error={campos.correo}>
            <input
              id="crear-correo"
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              autoComplete="email"
              className={claseInput}
            />
          </Campo>
          <Campo label="Contraseña" id="crear-pass" error={campos.contrasena}>
            <input
              id="crear-pass"
              type="password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              autoComplete="new-password"
              className={claseInput}
            />
          </Campo>
          <Boton type="submit" disabled={enviando} className="w-full">
            {enviando ? 'Creando…' : 'Crear cuenta'}
          </Boton>
        </form>
      ) : (
        <form onSubmit={onEntrar} className="space-y-4">
          <Campo label="Teléfono o correo" id="entrar-id" error={campos.telefono}>
            <input
              id="entrar-id"
              value={identificador}
              onChange={(e) => setIdentificador(e.target.value)}
              autoComplete="username"
              className={claseInput}
            />
          </Campo>
          <Campo label="Contraseña" id="entrar-pass" error={campos.contrasena}>
            <input
              id="entrar-pass"
              type="password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              autoComplete="current-password"
              className={claseInput}
            />
          </Campo>
          <Boton type="submit" disabled={enviando} className="w-full">
            {enviando ? 'Entrando…' : 'Iniciar sesión'}
          </Boton>
        </form>
      )}
    </div>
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
      {error && <p className="text-[13px] text-coral-d">{error}</p>}
    </div>
  )
}