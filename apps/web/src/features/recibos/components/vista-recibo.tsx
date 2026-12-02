'use client'

import {
  ETIQUETA_METODO_PAGO,
  etiquetaTurno,
  formatoFechaHora,
  formatoFechaServicio,
  formatoQ,
  reciboDe,
  rutaServicioCliente,
  type Recibo,
} from '@fixer/domain'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Boton, claseBoton } from '@/shared/ui/boton'
import { Logo } from '@/shared/ui/logo'
import { Vacio } from '@/shared/ui/vacio'
import { RECIBO } from '../content/textos'

function Cargando() {
  return (
    <p className="p-6 text-mut" aria-busy="true">
      {RECIBO.cargando}
    </p>
  )
}

/** Recibo imprimible del servicio (o del cargo por cancelar tarde). Lee el id de la ruta. */
export function PaginaRecibo() {
  const { id } = useParams<{ id: string }>()
  const enCliente = useEnCliente()
  if (!enCliente) return <Cargando />
  return <Contenido id={id} />
}

function Contenido({ id }: { id: string }) {
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : ''
  const solicitud = useConsulta(`recibo:${id}:${clienteId}`, async (r) => {
    const s = await r.obtenerSolicitud(id)
    return s && s.clienteId === clienteId ? s : null
  })
  const servicios = useConsulta('servicios', (r) => r.listarServicios())
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const cliente = useConsulta(`cliente:${clienteId}`, (r) => (clienteId ? r.obtenerCliente(clienteId) : Promise.resolve(null)))

  if (!clienteId || solicitud === undefined || !servicios || !proveedores || cliente === undefined) return <Cargando />

  const persona = solicitud?.proveedorId ? proveedores.find((p) => p.id === solicitud.proveedorId) : undefined
  const recibo = solicitud ? reciboDe(solicitud, servicios, persona?.nombre ?? null) : null

  if (!solicitud || !recibo) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12">
        <Vacio titulo={RECIBO.noHay} texto={RECIBO.noHayTexto}>
          <Link href={solicitud ? rutaServicioCliente(solicitud.id) : '/mi-hogar'} className={claseBoton('secundario', 'mt-6')}>
            {RECIBO.volver}
          </Link>
        </Vacio>
      </main>
    )
  }

  return <HojaRecibo recibo={recibo} cliente={cliente?.nombre ?? null} solicitudId={solicitud.id} />
}

function Dato({ termino, children }: { termino: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-mut">{termino}</dt>
      <dd className="font-semibold text-ink">{children}</dd>
    </div>
  )
}

export function HojaRecibo({
  recibo: r,
  cliente,
  solicitudId,
}: {
  recibo: Recibo
  cliente: string | null
  solicitudId: string
}) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 font-ui sm:pt-10 print:max-w-none print:p-0">
      <Link
        href={rutaServicioCliente(solicitudId)}
        className="mb-3 inline-flex min-h-11 items-center rounded-control text-[15px] font-semibold text-anil underline underline-offset-4 print:hidden"
      >
        ← {RECIBO.volver}
      </Link>

      <article
        aria-labelledby="recibo-titulo"
        className="rounded-card border border-line bg-white p-5 sm:p-8 print:border-0 print:p-0"
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <Logo className="text-xl" />
            <h1 id="recibo-titulo" className="mt-4 font-ui text-[26px] font-bold tracking-tight">
              {r.tipo === 'cancelacion' ? RECIBO.cancelacion : RECIBO.titulo}
            </h1>
            <p className="mt-1 font-semibold tabular-nums text-mut">{r.numero}</p>
          </div>
          {cliente && (
            <dl className="text-right">
              <Dato termino={RECIBO.para}>{cliente}</Dato>
            </dl>
          )}
        </header>

        <dl className="grid gap-4 border-b border-line py-5 sm:grid-cols-2">
          <Dato termino={RECIBO.servicio}>{r.codigo}</Dato>
          <Dato termino={RECIBO.fecha}>
            <span className="first-letter:uppercase">{formatoFechaServicio(r.fechaServicio)}</span> ·{' '}
            {etiquetaTurno(r.turno)}
          </Dato>
          {r.personal && <Dato termino={RECIBO.atendio}>{r.personal}</Dato>}
          <Dato termino={RECIBO.emitido}>{formatoFechaHora(r.emitidoEn)}</Dato>
          <Dato termino={RECIBO.metodo}>{ETIQUETA_METODO_PAGO[r.metodoPago]}</Dato>
          {r.metodoPropina && <Dato termino={RECIBO.metodoPropina}>{ETIQUETA_METODO_PAGO[r.metodoPropina]}</Dato>}
        </dl>

        <table className="mt-5 w-full text-left text-[15px]">
          <caption className="sr-only">Desglose del recibo {r.numero}</caption>
          <thead>
            <tr className="text-sm text-mut">
              <th scope="col" className="pb-2 font-semibold">
                {RECIBO.concepto}
              </th>
              <th scope="col" className="pb-2 text-right font-semibold">
                {RECIBO.monto}
              </th>
            </tr>
          </thead>
          <tbody>
            {r.lineas.map((l, i) => (
              <tr key={`${l.tipo}-${i}`} className="border-t border-line">
                <td className="py-2.5 pr-4">
                  {l.concepto}
                  {l.cantidad > 1 && <span className="text-mut"> × {l.cantidad}</span>}
                </td>
                <td
                  className={`py-2.5 text-right tabular-nums ${l.montoCentavos != null && l.montoCentavos < 0 ? 'text-ok' : ''}`}
                >
                  {l.montoCentavos == null ? <span className="text-mut">{RECIBO.incluido}</span> : formatoQ(l.montoCentavos)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {r.propinaCentavos > 0 && (
              <tr className="border-t border-line text-mut">
                <th scope="row" className="py-2.5 font-normal">
                  {RECIBO.subtotal}
                </th>
                <td className="py-2.5 text-right tabular-nums">{formatoQ(r.subtotalCentavos)}</td>
              </tr>
            )}
            <tr className="border-t-2 border-ink">
              <th scope="row" className="pt-3 text-lg font-bold">
                {RECIBO.total}
              </th>
              <td className="pt-3 text-right text-lg font-bold tabular-nums">{formatoQ(r.totalCentavos)}</td>
            </tr>
          </tfoot>
        </table>

        {r.pagoVerificadoEn && (
          <p className="mt-5 text-[15px] text-mut">{RECIBO.verificado(formatoFechaHora(r.pagoVerificadoEn))}</p>
        )}
        <p className="mt-5 rounded-control bg-soft px-4 py-3 text-[15px] text-ink print:border print:border-line">
          {RECIBO.noEsFactura}
        </p>
      </article>

      <div className="mt-6 print:hidden">
        <Boton onClick={() => window.print()} className="w-full sm:w-auto">
          {RECIBO.imprimir}
        </Boton>
      </div>
    </main>
  )
}
