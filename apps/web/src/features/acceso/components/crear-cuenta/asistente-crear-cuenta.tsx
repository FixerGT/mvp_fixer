'use client'

import { formatoTelefono } from '@fixer/domain'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  FormularioHogar,
  hogarVacio,
  validarBorradorHogar,
  type BorradorHogar,
} from '@/features/hogar/components/formulario-hogar'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { guardarSesion } from '../../hooks/use-sesion'

export function AsistenteCrearCuenta({ siguiente }: { siguiente: string }) {
  const router = useRouter()
  const [paso, setPaso] = useState<1 | 2>(1)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [hogar, setHogar] = useState<BorradorHogar>(hogarVacio)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [campos, setCampos] = useState<Record<string, string>>({})

  async function crear() {
    const errHogar = validarBorradorHogar(hogar)
    if (errHogar) {
      setError(errHogar)
      return
    }
    setEnviando(true)
    setError(null)
    setCampos({})
    const r = await repositorio().crearCuentaCliente({
      nombre,
      telefono,
      correo: correo.trim() ? correo.trim() : null,
      contrasena,
      primerHogar: hogar,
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

  if (paso === 1) {
    return (
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!nombre.trim() || !telefono.trim() || !contrasena) {
            setError('Completa nombre, teléfono y contraseña.')
            return
          }
          setError(null)
          setPaso(2)
        }}
      >
        <Alerta mensaje={error} />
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
        <Boton type="submit" className="w-full">
          Continuar
        </Boton>
      </form>
    )
  }

  return (
    <div className="mt-6 space-y-6">
      <Alerta mensaje={error} />
      <FormularioHogar valor={hogar} onChange={setHogar} error={error} mostrarVistaPrevia />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Boton type="button" variante="secundario" onClick={() => setPaso(1)}>
          Atrás
        </Boton>
        <Boton type="button" disabled={enviando} onClick={() => void crear()} className="flex-1">
          {enviando ? 'Creando…' : 'Crear cuenta'}
        </Boton>
      </div>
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
