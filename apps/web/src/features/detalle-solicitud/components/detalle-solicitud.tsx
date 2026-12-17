'use client'

import { FIXO_CONFIG, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Asignacion } from '@/features/asignacion/components/asignacion'
import { LineaTiempo } from '@/features/bitacora/components/linea-tiempo'
import { EvaluacionCliente, LlamadaCierre } from '@/features/cierre/components/llamada-cierre'
import { Cotizacion } from '@/features/cotizacion/components/cotizacion'
import { VerificacionCasa } from '@/features/direccion/components/verificacion-casa'
import { UbicacionPanel } from '@/features/en-camino/components/ubicacion-panel'
import { useVerificacionHogar } from '@/features/direccion/hooks/use-verificacion-hogar'
import { LlegadaSolicitud } from '@/features/llegada/components/llegada-solicitud'
import { OfertasPanel } from '@/features/ofertas/components/ofertas-panel'
import { Pago } from '@/features/pagos/components/pago'
import { PagoEquipo } from '@/features/pagos/components/pago-equipo'
import { Cargando, Seccion } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { siguientePaso } from '../model/siguiente-paso'
import { ResolverDisputa } from '@/features/disputas/components/resolver-disputa'
import { ChatPanel } from '@/features/chat/components/chat-panel'
import { CancelarSolicitud } from './cancelar-solicitud'
import { DatosSolicitud } from './datos-solicitud'
import { Encabezado } from './encabezado'
import { SiguientePaso } from './siguiente-paso'
import { VerificacionSolicitud } from './verificacion'

/** Detalle de una solicitud. Lee el id en el cliente (cacheComponents + useParams en <Suspense>). */
export function DetalleSolicitud() {
  const { id } = useParams<{ id: string }>()
  const s = useConsulta(`solicitud:${id}`, (r) => r.obtenerSolicitud(id))

  if (s === undefined) return <Cargando texto="Cargando solicitud…" />
  if (s === null)
    return (
      <div className="p-6">
        <h1 className="font-ui text-[18px] font-semibold tracking-normal">
          No encontramos esta solicitud
        </h1>
        <p className="mt-1 text-mut">Puede que se haya eliminado o que el enlace sea incorrecto.</p>
        <Link href="/panel" className="mt-3 inline-block font-semibold text-anil underline">
          Volver a la bandeja
        </Link>
      </div>
    )
  return <VistaDetalle s={s} />
}

function VistaDetalle({ s }: { s: Solicitud }) {
  const { actor } = usePanel()
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const proveedor = proveedores?.find((p) => p.id === s.proveedorId)?.nombre ?? null
  const verificacionCasa = useVerificacionHogar(s.hogarId)
  // Un solo botón principal por vista: el de la siguiente acción lógica.
  const paso = siguientePaso(s, actor.tipo, FIXO_CONFIG, {
    verificada: verificacionCasa === undefined ? undefined : verificacionCasa !== null,
  })

  return (
    <article className="min-h-full bg-bg lg:h-full lg:overflow-y-auto" data-tour="solicitud">
      <Encabezado s={s} proveedor={proveedor} whatsappPrincipal={paso === 'whatsapp'} />
      {/* En móvil todo va en una columna con los datos arriba; en pantallas anchas, datos e historial a la derecha. */}
      <div className="flex flex-col gap-6 p-4 md:p-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:p-8">
        <div className="contents lg:block lg:space-y-4">
          <div className="order-1 lg:order-none">
            <SiguientePaso key={s.actualizadaEn} s={s} paso={paso} />
          </div>
          <div className="order-4 empty:hidden lg:order-none">
            <LlegadaSolicitud s={s} principal={paso === 'llegada_manual'} />
          </div>
          <div className="order-4 lg:order-none">
            <VerificacionSolicitud s={s} />
          </div>
          <div className="order-5 empty:hidden lg:order-none">
            <OfertasPanel s={s} principal={paso === 'pasar_a_rapido'} />
          </div>
          <div className="order-5 lg:order-none">
            <Cotizacion s={s} principal={paso === 'cotizar'} />
          </div>
          <div className="order-6 lg:order-none">
            {s.pago ? <PagoEquipo s={s} /> : <Pago s={s} principal={paso === 'verificar_comprobante'} />}
          </div>
          <div className="order-7 lg:order-none">
            <ResolverDisputa s={s} principal={paso === 'resolver_disputa'} />
          </div>
          {/* Mensajes junto al reclamo: el equipo los revisa como evidencia. */}
          <div className="order-7 empty:hidden lg:order-none">
            <ChatPanel s={s} />
          </div>
          {s.evaluacion && (
            <div className="order-9 lg:order-none">
              <EvaluacionCliente s={s} />
            </div>
          )}
          <div className="order-10 empty:hidden lg:order-none">
            <CancelarSolicitud s={s} />
          </div>
        </div>
        <aside className="contents lg:block lg:space-y-4">
          <div className="order-2 lg:order-none">
            <DatosSolicitud s={s} />
          </div>
          <div className="order-2 lg:order-none">
            <UbicacionPanel s={s} proveedor={proveedor} />
          </div>
          <div className="order-3 lg:order-none">
            <VerificacionCasa s={s} principal={paso === 'verificar_hogar'} />
          </div>
          <div className="order-3 lg:order-none">
            <Asignacion s={s} principal={paso === 'asignar'} />
          </div>
          <div className="order-8 lg:order-none">
            <LlamadaCierre s={s} principal={paso === 'registrar_llamada'} />
          </div>
          <div className="order-11 lg:order-none">
            <Seccion id="historial" titulo="Historial">
              <LineaTiempo solicitudId={s.id} />
            </Seccion>
          </div>
        </aside>
      </div>
    </article>
  )
}
