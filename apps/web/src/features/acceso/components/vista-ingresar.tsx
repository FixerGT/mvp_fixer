'use client'

import { CONTRASENA_DEMO_CLIENTES, PIN_DEMO_EQUIPO, formatoTelefono } from '@fixer/domain'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { guardarUsuarioActivo } from '@/features/panel-shell/hooks/use-panel'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { cerrarSesion, guardarSesion } from '../hooks/use-sesion'
import { rutaSiguienteValida } from '../lib/siguiente'

type Camino = 'cliente' | 'equipo'
type PestañaCliente = 'entrar' | 'crear'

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
  const equipo = params.get('equipo') === '1'
  const siguiente = rutaSiguienteValida(params.get('siguiente'), equipo ? '/panel/resumen' : '/mi-hogar')

  const [camino, setCamino] = useState<Camino>(() => (equipo ? 'equipo' : 'cliente'))
  const [pestaña, setPestaña] = useState<PestañaCliente>(() => (modoCrear ? 'crear' : 'entrar'))

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:py-12">
      <h1 className="font-head text-[28px] font-bold text-ink">Ingresar</h1>

      <div
        role="tablist"
        aria-label="Soy cliente o equipo"
        className="mt-6 grid grid-cols-2 gap-2 rounded-full bg-soft p-1"
      >
        {(
          [
            ['cliente', 'Soy cliente'],
            ['equipo', 'Equipo Fixer'],
          ] as const
        ).map(([id, etiqueta]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={camino === id}
            onClick={() => setCamino(id)}
            className={`min-h-11 rounded-full text-[14px] font-bold ${
              camino === id ? 'bg-white text-anil shadow-sm' : 'text-mut'
            }`}
          >
            {etiqueta}
          </button>
        ))}
      </div>

      {camino === 'cliente' ? (
        <FormularioCliente pestaña={pestaña} onPestaña={setPestaña} siguiente={siguiente} />
      ) : (
        <FormularioEquipo siguiente={siguiente} />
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

function FormularioCliente({
  pestaña,
  onPestaña,
  siguiente,
}: {
  pestaña: PestañaCliente
  onPestaña: (p: PestañaCliente) => void
  siguiente: string
}) {
  const router = useRouter()
  const clientes = useConsulta('clientes-demo', (r) => r.listarClientes())
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [campos, setCampos] = useState<Record<string, string>>({})

  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [identificador, setIdentificador] = useState('')

  async function entrarComo(clienteId: string) {
    const c = clientes?.find((x) => x.id === clienteId)
    if (!c) return
    setEnviando(true)
    const r = await repositorio().iniciarSesionCliente({
      telefono: c.telefono,
      contrasena: CONTRASENA_DEMO_CLIENTES,
    })
    setEnviando(false)
    if (!r.ok) return
    cerrarSesion()
    guardarSesion({ tipo: 'cliente', id: r.valor.id })
    router.push(siguiente)
  }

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
    })
    setEnviando(false)
    if (!r.ok) {
      setError(r.error.mensaje)
      if (r.error.codigo === 'DATOS_INVALIDOS' && 'campos' in r.error) setCampos(r.error.campos)
      return
    }
    cerrarSesion()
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
    cerrarSesion()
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
          <Campo label="Teléfono (8 dígitos)" id="crear-tel" error={campos.telefono}>
            <input
              id="crear-tel"
              inputMode="numeric"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              autoComplete="tel"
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

      {pestaña === 'entrar' && clientes && clientes.length > 0 && (
        <details className="rounded-card border border-line bg-white px-4 py-3 text-[13px]">
          <summary className="cursor-pointer font-semibold text-mut">Entrar con una cuenta de ejemplo</summary>
          <ul className="mt-3 space-y-2">
            {clientes.slice(0, 4).map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => void entrarComo(c.id)}
                  className="w-full rounded-control border border-line px-3 py-2 text-left hover:bg-soft"
                >
                  <span className="font-semibold text-ink">{c.nombre}</span>
                  <span className="ml-2 text-mut">{formatoTelefono(c.telefono)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-mut">Contraseña de ejemplo: {CONTRASENA_DEMO_CLIENTES}</p>
        </details>
      )}
    </div>
  )
}

function FormularioEquipo({ siguiente }: { siguiente: string }) {
  const router = useRouter()
  const usuarios = useConsulta('usuarios-equipo', (r) => r.listarUsuarios())
  const opciones =
    usuarios?.filter((u) => ['u-andrea', 'u-lucia', 'u-jorge'].includes(u.id)) ?? []
  const [usuarioId, setUsuarioId] = useState('u-andrea')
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
      if (r.error.codigo === 'DATOS_INVALIDOS' && 'campos' in r.error) setCampos(r.error.campos)
      return
    }
    cerrarSesion()
    guardarSesion({ tipo: 'equipo', id: idEfectivo })
    guardarUsuarioActivo(idEfectivo)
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
          className={claseInput}
        />
      </Campo>
      <p className="text-[12px] text-mut">PIN de demostración: {PIN_DEMO_EQUIPO}</p>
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
      {error && <p className="text-[13px] text-coral-d">{error}</p>}
    </div>
  )
}