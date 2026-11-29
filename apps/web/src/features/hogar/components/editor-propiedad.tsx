'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { FormularioPropiedad } from './formulario-propiedad'

export function EditorPropiedadNueva() {
  const enCliente = useEnCliente()
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : null
  const servicios = useConsulta('servicios-hogar', (r) => r.listarServicios())
  const servicio = servicios?.find((s) => s.id === 'limpieza-basica')

  if (!enCliente || !clienteId || !servicio) {
    return <p className="p-6 text-mut">Cargando…</p>
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <Link href="/mi-hogar" className="text-[13px] font-semibold text-anil underline">
        Volver a Mi hogar
      </Link>
      <h1 className="mt-3 font-head text-[24px] font-bold">Agregar propiedad</h1>
      <div className="mt-6">
        <FormularioPropiedad clienteId={clienteId} servicio={servicio} />
      </div>
    </div>
  )
}

export function EditorPropiedadExistente() {
  const { id } = useParams<{ id: string }>()
  const enCliente = useEnCliente()
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : null
  const propiedad = useConsulta(`propiedad:${id}`, (r) =>
    (clienteId ? r.listarPropiedades(clienteId) : Promise.resolve([])).then((lista) =>
      lista.find((p) => p.id === id) ?? null,
    ),
  )
  const servicios = useConsulta('servicios-hogar', (r) => r.listarServicios())
  const servicio = servicios?.find((s) => s.id === 'limpieza-basica')

  if (!enCliente || !clienteId || !servicio || propiedad === undefined) {
    return <p className="p-6 text-mut">Cargando…</p>
  }
  if (propiedad === null) {
    return (
      <p className="p-6">
        No encontramos esta propiedad.{' '}
        <Link href="/mi-hogar" className="font-semibold text-anil underline">
          Volver
        </Link>
      </p>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <Link href="/mi-hogar" className="text-[13px] font-semibold text-anil underline">
        Volver a Mi hogar
      </Link>
      <h1 className="mt-3 font-head text-[24px] font-bold">Editar {propiedad.alias}</h1>
      <div className="mt-6">
        <FormularioPropiedad clienteId={clienteId} inicial={propiedad} servicio={servicio} />
      </div>
    </div>
  )
}