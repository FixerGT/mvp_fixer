'use client'

import { completarCuentaSchema, pendientesAlEntrar, type Cliente } from '@fixer/domain'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { EnlaceLegal } from '@/features/legal/components/cuadro-legal'
import { Campo, MensajeError, claseEntrada } from '@/features/solicitud/components/controles'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { COMPLETAR } from '../content/textos'
import { claseTitulo } from './entrar-con-codigo'

/**
 * Si nuestro equipo abrió la cuenta durante una llamada, la primera vez que el cliente entra le
 * pedimos que acepte el aviso de privacidad (y su nombre completo, si falta). Solo una vez:
 * la regla está en `pendientesAlEntrar` del dominio.
 */
export function CuentaCompleta({ clienteId, children }: { clienteId: string; children: ReactNode }) {
  const cliente = useConsulta(`cliente:${clienteId}`, (r) => r.obtenerCliente(clienteId))
  if (cliente === undefined) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-mut" aria-busy="true">
        <p>Cargando…</p>
      </div>
    )
  }
  if (cliente && pendientesAlEntrar(cliente).length > 0) return <CompletarCuenta cliente={cliente} />
  return children
}

function CompletarCuenta({ cliente }: { cliente: Cliente }) {
  const pide = pendientesAlEntrar(cliente)
  const [nombre, setNombre] = useState(cliente.nombre)
  const [acepta, setAcepta] = useState(false)
  const [campos, setCampos] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titulo.current?.focus()
  }, [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const input = { nombre, aceptaPrivacidad: acepta as true }
    const p = completarCuentaSchema.safeParse(input)
    if (!p.success) {
      const nuevos: Record<string, string> = {}
      for (const i of p.error.issues) nuevos[String(i.path[0])] ??= i.message
      setCampos(nuevos)
      document.getElementById(nuevos.nombre ? 'completar-nombre' : 'completar-privacidad')?.focus()
      return
    }
    setCampos({})
    setGuardando(true)
    setError(null)
    const r = await repositorio().completarCuentaCliente(cliente.id, input, {
      tipo: 'cliente',
      id: cliente.id,
      nombre: cliente.nombre,
    })
    setGuardando(false)
    if (!r.ok) {
      if (r.error.codigo === 'DATOS_INVALIDOS') setCampos(r.error.campos)
      setError(r.error.mensaje)
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <h1 ref={titulo} tabIndex={-1} className={claseTitulo}>
        {COMPLETAR.titulo}
      </h1>
      <p className="mt-2 text-[17px] text-mut">{COMPLETAR.texto}</p>
      <form noValidate onSubmit={guardar} className="mt-7 grid gap-5">
        <Campo
          id="completar-nombre"
          etiqueta={COMPLETAR.nombre}
          ayuda={pide.includes('nombre') ? COMPLETAR.nombreAyuda : undefined}
          error={campos.nombre}
        >
          {(p) => (
            <input
              {...p}
              autoComplete="name"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className={claseEntrada}
            />
          )}
        </Campo>
        <div>
          <label htmlFor="completar-privacidad" className="flex min-h-12 cursor-pointer items-start gap-3">
            <input
              id="completar-privacidad"
              type="checkbox"
              checked={acepta}
              onChange={(e) => setAcepta(e.target.checked)}
              aria-invalid={Boolean(campos.aceptaPrivacidad)}
              aria-describedby={campos.aceptaPrivacidad ? 'completar-privacidad-error' : undefined}
              className="mt-1 size-4 rounded border-line"
            />
            <span className="text-[15px]">{COMPLETAR.privacidad}</span>
          </label>
          <div className="mt-2 text-[15px]">
            <EnlaceLegal cual="privacidad">{COMPLETAR.leer}</EnlaceLegal>
          </div>
          <MensajeError id="completar-privacidad" error={campos.aceptaPrivacidad} />
        </div>
        <Alerta mensaje={error} />
        <Boton type="submit" disabled={guardando} aria-busy={guardando} className="w-full">
          {guardando ? COMPLETAR.guardando : COMPLETAR.guardar}
        </Boton>
      </form>
    </main>
  )
}
