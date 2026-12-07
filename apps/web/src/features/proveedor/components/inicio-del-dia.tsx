'use client'

import { hoyEnGuatemala, siguienteServicio, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { AvisosPersonal } from '@/features/avisos/components/avisos-personal'
import { useNoLeidos } from '@/features/chat/hooks/use-chat'
import { TeOfrecemos } from '@/features/ofertas/components/te-ofrecemos'
import { useActorPersonal } from '@/features/ofertas/hooks/use-personal'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { RUTAS } from '@/shared/lib/rutas'
import { Vacio } from '@/shared/ui/vacio'
import { INICIO } from '../content/textos'
import { useDisponibilidad } from '../hooks/use-dia-a-dia'
import { rangoServiciosProveedor } from '../model/rango'
import { AccesosDelDia } from './accesos-del-dia'
import { AvisoPausa } from './aviso-pausa'
import { TarjetaServicioProveedor } from './tarjeta-servicio-proveedor'

/** Servicios que todavía tiene por hacer (no terminados ni cerrados). */
const POR_HACER: readonly Solicitud['estado'][] = ['asignada', 'en_curso']

/**
 * Inicio del día del personal: lo pendiente por responder arriba, lo que sigue, hoy y los
 * próximos días, y los accesos a agenda, ganancias, calificaciones y disponibilidad.
 * Un solo botón principal: «Aceptar» del ofrecimiento que vence primero o, si no hay,
 * «Abrir servicio» del que sigue. En escritorio, los accesos van en una columna aparte.
 */
export function InicioDelDia() {
  const enCliente = useEnCliente()
  const actor = useActorPersonal()
  const proveedorId = actor?.id ?? ''
  const rango = rangoServiciosProveedor()
  const servicios = useConsulta(`proveedor-servicios:${proveedorId}:${rango.desde}`, (r) =>
    proveedorId ? r.listarServiciosDeProveedor(proveedorId, rango) : Promise.resolve([]),
  )
  const ofrecidos = useConsulta(actor ? `ofrecimientos:${actor.id}` : 'ofrecimientos:off', (r) =>
    actor ? r.listarOfrecimientos(actor) : Promise.resolve([]),
  )
  const catalogo = useConsulta('servicios', (r) => r.listarServicios())
  const disponibilidad = useDisponibilidad(actor)
  const noLeidos = useNoLeidos(proveedorId ? { tipo: 'proveedor', id: proveedorId, nombre: '' } : null)

  if (!enCliente || !actor || servicios === undefined || !catalogo) {
    return <p className="py-8 text-center text-mut">Cargando…</p>
  }

  const hoy = hoyEnGuatemala()
  const deHoy = servicios.filter((s) => s.fecha === hoy)
  const proximos = servicios.filter((s) => s.fecha > hoy)
  const sigue = siguienteServicio(
    servicios.filter((s) => POR_HACER.includes(s.estado)),
    hoy,
  )
  const hayOfrecidos = (ofrecidos?.length ?? 0) > 0
  const enPausa = disponibilidad?.ok === true && disponibilidad.valor.enPausa

  const tarjeta = (s: Solicitud) => {
    const esLaQueSigue = s.id === sigue?.id
    return (
      <li key={s.id}>
        {esLaQueSigue && <p className="mb-1.5 text-[14px] font-bold text-anil">{INICIO.loQueSigue}</p>}
        <TarjetaServicioProveedor
          solicitud={s}
          catalogo={catalogo}
          proveedorId={proveedorId}
          mensajesNuevos={noLeidos?.porSolicitud[s.id] ?? 0}
          principal={esLaQueSigue && !hayOfrecidos}
        />
      </li>
    )
  }

  // Una sola cuadrícula: en el teléfono, una columna en este orden; en escritorio, los accesos
  // ocupan la columna derecha de arriba abajo.
  const izquierda = 'lg:col-start-1'
  return (
    <div data-tour="inicio-personal" className="grid min-w-0 gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-x-10">
      {enPausa && <AvisoPausa className={izquierda} />}
      <TeOfrecemos className={izquierda} />
      <AvisosPersonal proveedorId={proveedorId} className={izquierda} />
      {servicios.length === 0 ? (
        <div className={izquierda}>
          <Vacio titulo={INICIO.sinServicios} texto={INICIO.sinServiciosTexto}>
            <Link
              href={RUTAS.disponibilidad}
              className="mt-4 inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-4"
            >
              {INICIO.irDisponibilidad}
            </Link>
          </Vacio>
        </div>
      ) : (
        <>
          <section aria-labelledby="servicios-hoy" className={izquierda}>
            <h2 id="servicios-hoy" className="font-head text-[22px] font-bold text-ink">
              {INICIO.hoy}
            </h2>
            {deHoy.length === 0 ? (
              <p className="mt-3 text-[16px] text-mut">{INICIO.sinHoyTexto}</p>
            ) : (
              <ul className="mt-4 space-y-3">{deHoy.map(tarjeta)}</ul>
            )}
          </section>
          <section aria-labelledby="servicios-proximos" className={izquierda}>
            <h2 id="servicios-proximos" className="font-head text-[20px] font-bold text-ink">
              {INICIO.proximos}
            </h2>
            {proximos.length === 0 ? (
              <p className="mt-3 text-[16px] text-mut">{INICIO.sinProximos}</p>
            ) : (
              <ul className="mt-4 grid gap-3 xl:grid-cols-2">{proximos.map(tarjeta)}</ul>
            )}
          </section>
        </>
      )}
      <AccesosDelDia actor={actor} className="lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1" />
    </div>
  )
}
