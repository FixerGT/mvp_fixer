'use client'

import type { Hogar } from '@fixer/domain'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import {
  FormularioHogar,
  borradorAHogar,
  erroresHogar,
  erroresHogarDesdeCampos,
  hogarVacio,
  primerCampoConError,
  validarBorradorHogar,
  type BorradorHogar,
  type ErroresHogar,
} from './formulario-hogar'

function hogarABorrador(h: Hogar): BorradorHogar {
  return {
    id: h.id,
    clienteId: h.clienteId,
    alias: h.alias,
    tipo: h.tipo,
    habitaciones: h.habitaciones,
    banos: h.banos,
    niveles: h.niveles,
    mascotas: h.mascotas,
    ubicacion: h.ubicacion,
    privado: h.privado,
  }
}

export function EditorHogarNuevo() {
  const enCliente = useEnCliente()
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : null
  const cliente = useConsulta(
    clienteId ? `cliente:${clienteId}` : 'sin-cliente',
    (r) => (clienteId ? r.obtenerCliente(clienteId) : Promise.resolve(null)),
  )

  if (!enCliente || !clienteId || cliente === undefined) {
    return <p className="p-6 text-mut">Cargando…</p>
  }

  return <FormularioGuardar clienteId={clienteId} nombreCliente={cliente?.nombre ?? 'Cliente'} titulo="Agregar casa" />
}

export function EditorHogarExistente() {
  const { id } = useParams<{ id: string }>()
  const enCliente = useEnCliente()
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : null
  const hogar = useConsulta(`hogar:${id}:${clienteId}`, (r) =>
    (clienteId ? r.listarHogares(clienteId) : Promise.resolve([])).then((lista) =>
      lista.find((h) => h.id === id) ?? null,
    ),
  )
  const cliente = useConsulta(
    clienteId ? `cliente:${clienteId}` : 'sin-cliente',
    (r) => (clienteId ? r.obtenerCliente(clienteId) : Promise.resolve(null)),
  )

  if (!enCliente || !clienteId || hogar === undefined || cliente === undefined) {
    return <p className="p-6 text-mut">Cargando…</p>
  }
  if (hogar === null) {
    return (
      <p className="p-6">
        No encontramos esta casa.{' '}
        <Link href="/mi-hogar" className="font-semibold text-anil underline">
          Volver
        </Link>
      </p>
    )
  }

  return (
    <FormularioGuardar
      clienteId={clienteId}
      nombreCliente={cliente?.nombre ?? 'Cliente'}
      titulo={`Editar ${hogar.alias}`}
      inicial={hogar}
    />
  )
}

function FormularioGuardar({
  clienteId,
  nombreCliente,
  titulo,
  inicial,
}: {
  clienteId: string
  nombreCliente: string
  titulo: string
  inicial?: Hogar
}) {
  const router = useRouter()
  const [borrador, setBorrador] = useState<BorradorHogar>(() =>
    inicial ? hogarABorrador(inicial) : { ...hogarVacio(), clienteId },
  )
  const [error, setError] = useState<string | null>(null)
  const [errores, setErrores] = useState<ErroresHogar>({})
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    const mapa = erroresHogar(borrador)
    if (primerCampoConError(mapa)) {
      setErrores(mapa)
      setError(null)
      return
    }
    const msg = validarBorradorHogar(borrador)
    if (msg) {
      setError(msg)
      return
    }
    setEnviando(true)
    setError(null)
    setErrores({})
    const hogar = borradorAHogar(borrador, clienteId, inicial)
    const actor = { tipo: 'cliente' as const, id: clienteId, nombre: nombreCliente }
    const res = await repositorio().guardarHogar(hogar, actor)
    setEnviando(false)
    if (!res.ok) {
      if (res.error.codigo === 'DATOS_INVALIDOS') {
        const delServidor = erroresHogarDesdeCampos(res.error.campos)
        if (primerCampoConError(delServidor)) {
          setErrores(delServidor)
          return
        }
      }
      setError(res.error.mensaje)
      return
    }
    router.push('/mi-hogar')
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-12">
      <Link
        href="/mi-hogar"
        className="inline-flex min-h-11 items-center text-[14px] font-semibold text-anil underline underline-offset-4"
      >
        Volver a Mi hogar
      </Link>
      <h1 className="mt-4 font-head text-[28px] font-bold text-ink md:text-[32px]">{titulo}</h1>
      <form noValidate onSubmit={(e) => void enviar(e)} className="mt-8 space-y-6">
        <FormularioHogar
          valor={borrador}
          onChange={(v) => {
            setBorrador(v)
            if (primerCampoConError(errores) || error) {
              setErrores({})
              setError(null)
            }
          }}
          error={error}
          errores={errores}
        />
        <Boton type="submit" disabled={enviando} className="w-full sm:w-auto">
          {enviando ? 'Guardando…' : 'Guardar casa'}
        </Boton>
        <Alerta mensaje={error} />
      </form>
    </div>
  )
}