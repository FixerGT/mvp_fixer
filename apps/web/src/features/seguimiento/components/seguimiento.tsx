'use client'

import { FIXO_CONFIG, enlaceWhatsApp, puede, type Proveedor, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { useEnCliente } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'
import { TarjetaEvaluacion } from '@/features/evaluacion/components/tarjeta-evaluacion'
import { NO_ENCONTRADA } from '../content/textos'
import { useAccionCliente, useSeguimiento } from '../hooks/use-seguimiento'
import { rutaDetallePanel, vieneDelPanel } from '../model/enlaces-demo'
import { accionPrincipal, mensajeWhatsApp } from '../model/seguimiento'
import { DialogoCancelar } from './dialogo-cancelar'
import { EncabezadoEstado } from './encabezado-estado'
import { LineaTiempo } from './linea-tiempo'
import { ResumenSolicitud } from './resumen-solicitud'
import { TarjetaCotizacion } from './tarjeta-cotizacion'
import { TarjetaPago } from './tarjeta-pago'

/** Seguimiento privado. Lee el token con useParams (va dentro de <Suspense> en la página). */
export function Seguimiento() {
  const { token } = useParams<{ token: string }>()
  const enCliente = useEnCliente()
  if (!enCliente) return <CargandoSeguimiento />
  return <Contenido token={token} />
}

export function CargandoSeguimiento() {
  return (
    <main
      className="mx-auto w-full max-w-5xl px-4 pt-6 font-ui"
      aria-busy="true"
      aria-label="Cargando tu solicitud"
    >
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-full bg-soft" />
        <div className="h-8 w-40 rounded bg-soft" />
      </div>
      <div className="mt-4 h-5 w-3/4 max-w-md rounded bg-soft" />
      <div className="mt-6 h-48 rounded-card bg-soft lg:max-w-[calc(100%-24rem)]" />
    </main>
  )
}

function Contenido({ token }: { token: string }) {
  const { solicitud, servicios, proveedores } = useSeguimiento(token)
  if (solicitud === undefined) return <CargandoSeguimiento />
  if (solicitud === null) return <NoEncontrada />
  const nombreServicio = servicios?.find((x) => x.id === solicitud.servicioId)?.nombre
  return <Detalle solicitud={solicitud} nombreServicio={nombreServicio} proveedores={proveedores} />
}

function Detalle({
  solicitud: s,
  nombreServicio,
  proveedores,
}: {
  solicitud: Solicitud
  nombreServicio: string | undefined
  proveedores: Proveedor[] | undefined
}) {
  const principal = accionPrincipal(s, FIXO_CONFIG)
  const evaluar = useAccionCliente(s)
  const puedeEvaluar = puede(s, 'evaluar', 'cliente', FIXO_CONFIG).ok
  const puedeCancelar = puede(s, 'cancelar', 'cliente', FIXO_CONFIG).ok
  const desdePanel = vieneDelPanel(useSearchParams().get('desde'))

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-16 font-ui sm:pt-10">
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
              nombreServicio={nombreServicio}
              proveedores={proveedores}
            />
          </div>
        </div>

        <div className="grid min-w-0 gap-4 lg:sticky lg:top-20">
          <LineaTiempo solicitud={s} />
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
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.2z" />
              </svg>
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

function NoEncontrada() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-14 pb-16 text-center font-ui">
      <div
        aria-hidden
        className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-sol-l text-sol-d"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-10 w-10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4.2-4.2" />
        </svg>
      </div>
      <h1 className="mt-5 font-ui text-[26px] font-bold leading-tight tracking-tight">
        {NO_ENCONTRADA.titulo}
      </h1>
      <p className="mt-3 text-[17px] text-mut">{NO_ENCONTRADA.texto}</p>
      <div className="mt-8 grid gap-3">
        <Link href="/solicitar" className={claseBoton('principal', 'w-full')}>
          {NO_ENCONTRADA.pedir}
        </Link>
        <a
          href={enlaceWhatsApp(
            FIXO_CONFIG.whatsapp.numeroAtencion,
            'Hola Fixer, no puedo abrir el enlace de mi solicitud',
          )}
          target="_blank"
          rel="noopener noreferrer"
          className={claseBoton('fantasma', 'w-full')}
        >
          Escribir a Fixer por WhatsApp
        </a>
      </div>
    </main>
  )
}
