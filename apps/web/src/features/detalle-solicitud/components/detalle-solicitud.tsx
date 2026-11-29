'use client'

import { FIXO_CONFIG, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Asignacion } from '@/features/asignacion/components/asignacion'
import { LineaTiempo } from '@/features/bitacora/components/linea-tiempo'
import { EvaluacionCliente, LlamadaCierre } from '@/features/cierre/components/llamada-cierre'
import { ClienteSolicitud } from '@/features/clientes/components/cliente-solicitud'
import { Cotizacion } from '@/features/cotizacion/components/cotizacion'
import { DireccionSolicitud } from '@/features/direccion/components/direccion-solicitud'
import { LlegadaSolicitud } from '@/features/llegada/components/llegada-solicitud'
import { Pago } from '@/features/pagos/components/pago'
import { Cargando, Seccion } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { siguientePaso } from '../model/siguiente-paso'
import { CancelarSolicitud } from './cancelar-solicitud'
import { DatosSolicitud } from './datos-solicitud'
import { Encabezado } from './encabezado'
import { SiguientePaso } from './siguiente-paso'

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
        <p className="mt-1 text-mut">Puede que la demo se haya reiniciado.</p>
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
  // Un solo botón principal por vista: el de la siguiente acción lógica.
  const paso = siguientePaso(s, actor.tipo, FIXO_CONFIG)

  return (
    <article className="min-h-full bg-bg">
      <Encabezado s={s} proveedor={proveedor} whatsappPrincipal={paso === 'whatsapp'} />
      {/* En móvil todo va en una columna con los datos arriba; en pantallas anchas, datos e historial a la derecha. */}
      <div className="flex flex-col gap-4 p-4 lg:p-5 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] xl:items-start">
        <div className="contents xl:block xl:space-y-4">
          <div className="order-1">
            {/* key: al cambiar la solicitud se limpian avisos de intentos anteriores. */}
            <SiguientePaso key={s.actualizadaEn} s={s} paso={paso} />
          </div>
          <div className="order-4">
            <Cotizacion s={s} principal={paso === 'cotizar'} />
          </div>
          <div className="order-5">
            <Pago s={s} principal={paso === 'verificar_comprobante'} />
          </div>
          <div className="order-6">
            <DireccionSolicitud s={s} principal={paso === 'verificar_direccion'} />
          </div>
          <div className="order-7">
            <Asignacion s={s} principal={paso === 'asignar'} />
          </div>
          <div className="order-8 empty:hidden">
            {/* Si el código se bloqueó, registrar a mano es lo que toca. */}
            <LlegadaSolicitud s={s} principal={paso === 'llegada' && !!s.llegada?.bloqueada} />
          </div>
          <div className="order-9">
            <LlamadaCierre s={s} principal={paso === 'registrar_llamada'} />
          </div>
          {s.evaluacion && (
            <div className="order-10">
              <EvaluacionCliente s={s} />
            </div>
          )}
          <div className="order-12 empty:hidden">
            <CancelarSolicitud s={s} />
          </div>
        </div>
        <div className="contents xl:block xl:space-y-4">
          <div className="order-2">
            <DatosSolicitud s={s} />
          </div>
          <div className="order-3">
            <ClienteSolicitud s={s} />
          </div>
          <div className="order-11">
            <Seccion id="historial" titulo="Historial">
              <LineaTiempo solicitudId={s.id} />
            </Seccion>
          </div>
        </div>
      </div>
    </article>
  )
}
