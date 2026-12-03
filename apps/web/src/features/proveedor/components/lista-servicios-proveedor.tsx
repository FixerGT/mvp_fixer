'use client'

import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { AvisosPersonal } from '@/features/avisos/components/avisos-personal'
import { useNoLeidos } from '@/features/chat/hooks/use-chat'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { rangoServiciosProveedor } from '../model/rango'
import { MiCalificacion } from './mi-calificacion'
import { TarjetaServicioProveedor } from './tarjeta-servicio-proveedor'

export function ListaServiciosProveedor() {
  const enCliente = useEnCliente()
  const sesion = useSesion()
  const proveedorId = sesion?.tipo === 'proveedor' ? sesion.id : ''
  const rango = rangoServiciosProveedor()
  const servicios = useConsulta(
    `proveedor-servicios:${proveedorId}:${rango.desde}`,
    (r) => (proveedorId ? r.listarServiciosDeProveedor(proveedorId, rango) : Promise.resolve([])),
  )
  const catalogo = useConsulta('servicios', (r) => r.listarServicios())
  const noLeidos = useNoLeidos(proveedorId ? { tipo: 'proveedor', id: proveedorId, nombre: '' } : null)

  if (!enCliente || !proveedorId || servicios === undefined || !catalogo) {
    return <p className="py-8 text-center text-mut">Cargando…</p>
  }

  const hoy = new Date().toISOString().slice(0, 10)
  const deHoy = servicios.filter((s) => s.fecha === hoy)
  const proximos = servicios.filter((s) => s.fecha > hoy)

  return (
    <div className="space-y-10">
      <AvisosPersonal proveedorId={proveedorId} />
      <section>
        <h2 className="font-head text-[22px] font-bold text-ink">Hoy</h2>
        {deHoy.length === 0 ? (
          <Vacio titulo="Sin servicios hoy" texto="Cuando te asignen uno, lo verás aquí." />
        ) : (
          <ul className="mt-4 space-y-3">
            {deHoy.map((s) => (
              <li key={s.id}>
                <TarjetaServicioProveedor
                  solicitud={s}
                  catalogo={catalogo}
                  proveedorId={proveedorId}
                  mensajesNuevos={noLeidos?.porSolicitud[s.id] ?? 0}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="font-head text-[20px] font-bold text-ink">Próximos</h2>
        {proximos.length === 0 ? (
          <p className="mt-3 text-[16px] text-mut">No tienes servicios en los próximos días.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {proximos.map((s) => (
              <li key={s.id}>
                <TarjetaServicioProveedor
                  solicitud={s}
                  catalogo={catalogo}
                  proveedorId={proveedorId}
                  mensajesNuevos={noLeidos?.porSolicitud[s.id] ?? 0}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      {servicios.length === 0 && (
        <Vacio titulo="Sin servicios por ahora" texto="Aquí verás las limpiezas que te asignemos." />
      )}
      <MiCalificacion proveedorId={proveedorId} />
    </div>
  )
}