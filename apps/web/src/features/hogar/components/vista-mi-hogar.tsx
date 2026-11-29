'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'
import { Vacio } from '@/shared/ui/vacio'
import { guardarClienteDemo, useClienteDemoGuardado } from '../hooks/use-cliente-demo'
import { ListaSolicitudesCliente } from './lista-solicitudes-cliente'
import { SelectorCliente } from './selector-cliente'
import { TarjetaPropiedad } from './tarjeta-propiedad'

export function VistaMiHogar() {
  const enCliente = useEnCliente()
  if (!enCliente) {
    return <p className="p-6 text-mut">Cargando…</p>
  }
  return <Contenido />
}

function Contenido() {
  const clientes = useConsulta('clientes-demo', (r) => r.listarClientes())
  const guardado = useClienteDemoGuardado()
  const clienteId =
    guardado && clientes?.some((c) => c.id === guardado) ? guardado : clientes?.[0]?.id ?? null

  useEffect(() => {
    if (clientes && clienteId && !guardado) guardarClienteDemo(clienteId)
  }, [clientes, clienteId, guardado])

  if (!clientes || !clienteId) {
    return <p className="p-6 text-mut">Cargando clientes de ejemplo…</p>
  }

  return <MiHogar clienteId={clienteId} />
}

function MiHogar({ clienteId }: { clienteId: string }) {
  const propiedades = useConsulta(`propiedades:${clienteId}`, (r) => r.listarPropiedades(clienteId))
  const solicitudes = useConsulta(`solicitudes-cliente:${clienteId}`, (r) =>
    r.listarSolicitudesDeCliente(clienteId),
  )
  const servicios = useConsulta('servicios-hogar', (r) => r.listarServicios())
  const servicioBasico = servicios?.find((s) => s.id === 'limpieza-basica')

  if (!propiedades || !solicitudes || !servicioBasico) {
    return <p className="p-6 text-mut">Cargando tu hogar…</p>
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6">
      <header className="space-y-3">
        <h1 className="font-head text-[26px] font-bold text-ink">Mi hogar</h1>
        <SelectorCliente />
      </header>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-ui text-[18px] font-semibold">Tus propiedades</h2>
          <Link href="/mi-hogar/propiedad/nueva" className={claseBoton('secundario', 'min-h-11 px-4 text-[13px]')}>
            Agregar propiedad
          </Link>
        </div>
        {propiedades.length === 0 ? (
          <Vacio titulo="Aún no hay propiedades" texto="Registra el lugar donde quieres la limpieza." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {propiedades.map((p) => (
              <TarjetaPropiedad key={p.id} propiedad={p} servicio={servicioBasico} />
            ))}
          </div>
        )}
      </section>

      <ListaSolicitudesCliente solicitudes={solicitudes} />
    </div>
  )
}