'use client'

import {
  FIXO_CONFIG,
  enlaceWhatsApp,
  puede,
  resumen,
  type Proveedor,
  type ServicioCatalogo,
  type Solicitud,
} from '@fixer/domain'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { claseBoton } from '@/shared/ui/boton'
import { ChatServicio } from '@/features/chat/components/chat-servicio'
import { TarjetaEnCamino } from '@/features/en-camino/components/tarjeta-en-camino'
import { TarjetaEvaluacion } from '@/features/evaluacion/components/tarjeta-evaluacion'
import { ConfirmacionServicio } from '@/features/hogar/components/confirmacion-servicio'
import { OfertasCliente } from '@/features/ofertas/components/ofertas-cliente'
import { useAccionCliente } from '../hooks/use-seguimiento'
import { rutaDetallePanel, vieneDelPanel } from '../model/enlaces-demo'
import { accionPrincipal, actorCliente, mensajeWhatsApp, nombreDePila } from '../model/seguimiento'
import { DialogoCancelar } from './dialogo-cancelar'
import { EncabezadoEstado } from './encabezado-estado'
import { LineaTiempo } from './linea-tiempo'
import { ResumenSolicitud } from './resumen-solicitud'
import { TarjetaCotizacion } from './tarjeta-cotizacion'
import { TarjetaLlegada } from './tarjeta-llegada'
import { TarjetaPago } from './tarjeta-pago'
import { TarjetaProveedor } from './tarjeta-proveedor'

export function DetalleSeguimiento({
  solicitud: s,
  servicios,
  proveedores,
  ocultarDireccion,
  volverHref,
  volverEtiqueta,
  conCodigosLlegada = false,
  chatClienteId,
}: {
  solicitud: Solicitud
  servicios: ServicioCatalogo[]
  proveedores: Proveedor[] | undefined
  ocultarDireccion?: boolean
  volverHref?: string
  volverEtiqueta?: string
  /** Solo el cliente con sesión ve el QR y el código de llegada (el enlace privado no). */
  conCodigosLlegada?: boolean
  /** Cliente con sesión: chat con la persona asignada (el enlace privado no lo tiene). */
  chatClienteId?: string
}) {
  const res = resumen(s.items, servicios, s.hogarSnapshot)
  const nombreServicio = res.lineas.find((l) => l.tipo === 'base')?.nombre ?? res.lineas[0]?.nombre
  const principal = accionPrincipal(s, FIXO_CONFIG)
  const evaluar = useAccionCliente(s)
  const puedeEvaluar = puede(s, 'evaluar', 'cliente', FIXO_CONFIG).ok
  const puedeCancelar = puede(s, 'cancelar', 'cliente', FIXO_CONFIG).ok
  const puedeConfirmar = puede(s, 'confirmar_servicio', 'cliente', FIXO_CONFIG).ok
  const puedeReclamar = puede(s, 'abrir_disputa', 'cliente', FIXO_CONFIG).ok
  const desdePanel = vieneDelPanel(useSearchParams().get('desde'))
  const proveedor = s.proveedorId ? proveedores?.find((p) => p.id === s.proveedorId) : undefined
  const muestraProveedor =
    proveedor && ['asignada', 'en_curso', 'finalizada', 'cerrada'].includes(s.estado)

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-16 font-ui sm:pt-10">
      {volverHref && (
        <Link
          href={volverHref}
          className="mb-3 inline-flex min-h-11 items-center rounded-control text-[15px] font-semibold text-anil underline underline-offset-4"
        >
          ← {volverEtiqueta ?? 'Volver'}
        </Link>
      )}
      {desdePanel && (
        <Link
          href={rutaDetallePanel(s.id)}
          className="mb-3 inline-flex min-h-11 items-center rounded-control text-[15px] font-semibold text-anil underline underline-offset-4"
        >
          ← Volver al panel
        </Link>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
        <div className="grid min-w-0 gap-4">
          <EncabezadoEstado solicitud={s} nombreServicio={nombreServicio} />
          {(puedeConfirmar || puedeReclamar) && (
            <ConfirmacionServicio solicitud={s} proveedor={proveedor} />
          )}
          <OfertasCliente solicitud={s} clienteId={chatClienteId} principal={principal === 'elegir_oferta'} />
          {muestraProveedor && proveedor && (
            <TarjetaProveedor proveedor={proveedor} solicitud={s} clienteId={chatClienteId} />
          )}
          {conCodigosLlegada && proveedor && (
            <TarjetaEnCamino solicitud={s} nombre={nombreDePila(proveedor.nombre)} />
          )}
          {conCodigosLlegada && proveedor && (
            <TarjetaLlegada solicitud={s} nombre={nombreDePila(proveedor.nombre)} />
          )}
          {chatClienteId && s.proveedorId && (
            <ChatServicio solicitudId={s.id} actor={actorCliente(s, chatClienteId)} />
          )}
          <div className="mt-2 grid gap-4">
            <TarjetaCotizacion solicitud={s} principal={principal === 'aceptar_cotizacion'} />
            <TarjetaPago solicitud={s} principal={principal === 'subir_comprobante'} />
            {(puedeEvaluar || s.evaluacion) && (
              <TarjetaEvaluacion
                evaluacion={s.evaluacion}
                principal={principal === 'evaluar'}
                enviando={evaluar.enviando}
                error={evaluar.error}
                onEnviar={(estrellas, comentario) =>
                  evaluar.ejecutar({ tipo: 'evaluar', estrellas, comentario })
                }
              />
            )}
            <ResumenSolicitud
              solicitud={s}
              lineas={res.lineas}
              proveedores={proveedores}
              ocultarDireccion={ocultarDireccion}
            />
          </div>
        </div>

        <div className="grid min-w-0 gap-4 lg:sticky lg:top-20">
          <LineaTiempo solicitud={s} />
          {/* Sin persona asignada, el chat espera en la columna lateral. */}
          {chatClienteId && !s.proveedorId && (
            <ChatServicio solicitudId={s.id} actor={actorCliente(s, chatClienteId)} />
          )}
          <section
            aria-labelledby="ayuda-titulo"
            className="rounded-card border border-line bg-white p-5"
          >
            <h2 id="ayuda-titulo" className="font-ui text-lg font-bold tracking-tight">
              ¿Dudas?
            </h2>
            <p className="mt-1 text-[15px] text-mut">Nuestro equipo te responde por WhatsApp.</p>
            <a
              href={enlaceWhatsApp(FIXO_CONFIG.whatsapp.numeroAtencion, mensajeWhatsApp(s.codigo))}
              target="_blank"
              rel="noopener noreferrer"
              className={claseBoton(
                'secundario',
                'mt-4 w-full px-4! text-center whitespace-normal!',
              )}
            >
              Escribir a Fixer por WhatsApp
            </a>
            {puedeCancelar && (
              <div className="mt-3 text-center">
                <DialogoCancelar solicitud={s} />
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}