'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'
import { CargandoSeguimiento } from './seguimiento'
import { DetalleSeguimiento } from './detalle-seguimiento'

export { CargandoSeguimiento }

/** Seguimiento con sesión de cliente por id de solicitud. */
export function SeguimientoSesion() {
  const { id } = useParams<{ id: string }>()
  const enCliente = useEnCliente()
  if (!enCliente) return <CargandoSeguimiento />
  return <Contenido id={id} />
}

function Contenido({ id }: { id: string }) {
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : ''
  const solicitud = useConsulta(`solicitud-cliente:${id}:${clienteId}`, async (r) => {
    const s = await r.obtenerSolicitud(id)
    if (!s || s.clienteId !== clienteId) return null
    return s
  })
  const servicios = useConsulta('servicios', (r) => r.listarServicios())
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())

  if (!clienteId || solicitud === undefined || !servicios || !proveedores) {
    return <CargandoSeguimiento />
  }

  if (solicitud === null) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12 text-center">
        <h1 className="font-head text-[24px] font-bold">No encontramos este servicio</h1>
        <Link href="/mi-hogar" className={`mt-6 inline-flex ${claseBoton('principal')}`}>
          Volver a Mi hogar
        </Link>
      </main>
    )
  }

  return (
    <DetalleSeguimiento
      solicitud={solicitud}
      servicios={servicios}
      proveedores={proveedores}
      ocultarDireccion={false}
      volverHref="/mi-hogar"
      volverEtiqueta="Volver a Mi hogar"
      conCodigosLlegada
      chatClienteId={clienteId}
    />
  )
}