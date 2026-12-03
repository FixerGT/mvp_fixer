'use client'

import {
  ETIQUETA_MOTIVO_RECLAMO,
  ETIQUETA_RESULTADO_RECLAMO,
  etiquetaTurno,
  formatoFechaHora,
  formatoFechaServicio,
  formatoQ,
  formatoTelefono,
  nombreMunicipio,
  normalizarTelefono,
  type FichaCliente,
} from '@fixer/domain'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Cargando, EstadoChip, Seccion, claseBotonPanel } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { FICHA } from '../content/textos'

/** Ficha del cliente para el equipo. Lee el id en el cliente (cacheComponents + useParams en <Suspense>). */
export function FichaClienteVista() {
  const { id } = useParams<{ id: string }>()
  const { actor } = usePanel()
  const ficha = useConsulta(`ficha-cliente:${id}`, (r) => r.fichaCliente(id, actor))

  if (ficha === undefined) return <Cargando texto="Cargando ficha…" />
  if (!ficha.ok)
    return (
      <div className="p-6">
        <h1 className="font-ui text-[18px] font-semibold tracking-normal">{FICHA.noEncontrado}</h1>
        <p className="mt-1 text-mut">{ficha.error.mensaje}</p>
        <Link href="/panel/clientes" className="mt-3 inline-block font-semibold text-anil underline">
          {FICHA.volver}
        </Link>
      </div>
    )
  return <Ficha f={ficha.valor} />
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-card border border-line bg-white p-3">
      <dt className="text-[12.5px] font-semibold text-mut">{titulo}</dt>
      <dd className="mt-0.5 font-ui text-[18px] font-semibold tabular-nums">{valor}</dd>
    </div>
  )
}

function Ficha({ f }: { f: FichaCliente }) {
  const c = f.cliente
  const r = f.resumen
  return (
    <div className="mx-auto h-full min-h-0 w-full max-w-6xl overflow-y-auto px-4 py-4 lg:px-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-ui text-[20px] font-semibold tracking-normal">{c.nombre}</h1>
          <p className="text-mut tabular-nums">
            {formatoTelefono(c.telefono)}
            {c.correo ? ` · ${c.correo}` : ''}
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {c.porTelefono && (
              <span className="rounded-full bg-anil-l px-2 py-0.5 text-[12px] font-semibold text-anil-d">{FICHA.porTelefono}</span>
            )}
            {c.privacidadPendiente && (
              <span className="rounded-full bg-sol-l px-2 py-0.5 text-[12px] font-semibold text-sol-d">
                {FICHA.privacidadPendiente}
              </span>
            )}
          </div>
        </div>
        <a href={`tel:+502${normalizarTelefono(c.telefono)}`} className={claseBotonPanel('secundario')}>
          {FICHA.llamar}
        </a>
      </header>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <Dato titulo={FICHA.servicios} valor={String(r.servicios)} />
        <Dato titulo={FICHA.terminados} valor={String(r.terminados)} />
        <Dato titulo={FICHA.cancelados} valor={String(r.cancelados)} />
        <Dato titulo={FICHA.gasto} valor={formatoQ(r.gastoTotalCentavos)} />
        <Dato titulo={FICHA.promedioDado} valor={r.promedioDado === null ? '—' : `${r.promedioDado.toFixed(1)} ★`} />
      </dl>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-4">
          <Seccion titulo={FICHA.historial}>
            {f.servicios.length === 0 ? (
              <p className="text-mut">{FICHA.sinServicios}</p>
            ) : (
              <ul className="divide-y divide-line">
                {f.servicios.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <Link href={`/panel/solicitud/${s.id}`} className="font-semibold text-anil-d tabular-nums hover:underline">
                      {s.codigo}
                    </Link>
                    <span className="text-[13px]">
                      {formatoFechaServicio(s.fecha)} · {etiquetaTurno(s.turno)}
                    </span>
                    <EstadoChip estado={s.estado} />
                    <span className="w-full text-[13px] text-mut sm:w-auto sm:flex-1 sm:text-right">
                      {s.casa}
                      {s.personal ? ` · ${s.personal}` : ''}
                      {s.montoCentavos !== null ? ` · ${formatoQ(s.montoCentavos)}` : ''}
                      {s.estrellas ? ` · ${s.estrellas} ★` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>
          <Seccion titulo={FICHA.calificaciones}>
            {f.calificaciones.length === 0 ? (
              <p className="text-mut">{FICHA.sinCalificaciones}</p>
            ) : (
              <ul className="space-y-3">
                {f.calificaciones.map((k) => (
                  <li key={k.solicitudId}>
                    <p className="font-semibold">
                      {k.estrellas} ★ · {k.codigo}
                      {k.personal ? ` · ${k.personal}` : ''}
                    </p>
                    {k.comentario && <p className="mt-0.5">«{k.comentario}»</p>}
                    {k.etiquetas.length > 0 && <p className="mt-0.5 text-[13px] text-mut">{k.etiquetas.join(' · ')}</p>}
                    <p className="text-[12px] text-mut">{formatoFechaHora(k.en)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>
          <Seccion titulo={FICHA.reclamos}>
            {f.reclamos.length === 0 ? (
              <p className="text-mut">{FICHA.sinReclamos}</p>
            ) : (
              <ul className="space-y-2">
                {f.reclamos.map((k) => (
                  <li key={k.solicitudId} className="flex flex-wrap items-center gap-2">
                    <Link href={`/panel/solicitud/${k.solicitudId}`} className="font-semibold text-anil-d hover:underline">
                      {k.codigo}
                    </Link>
                    <span>{ETIQUETA_MOTIVO_RECLAMO[k.motivo]}</span>
                    <span className="text-[13px] text-mut">
                      {k.abierto ? FICHA.abierto : k.resultado ? ETIQUETA_RESULTADO_RECLAMO[k.resultado] : ''} ·{' '}
                      {formatoFechaHora(k.en)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>
        </div>
        <aside className="space-y-4">
          <Seccion titulo={FICHA.casas}>
            {f.casas.length === 0 ? (
              <p className="text-mut">{FICHA.sinCasas}</p>
            ) : (
              <ul className="space-y-2">
                {f.casas.map((h) => (
                  <li key={h.id}>
                    <p className="font-semibold">{h.alias}</p>
                    <p className="text-[13px] text-mut">
                      {nombreMunicipio(h.municipioId)}
                      {h.zona ? `, zona ${h.zona}` : ''} · {h.verificada ? FICHA.verificada : FICHA.sinVerificar}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[12px] text-mut">{FICHA.privacidad}</p>
          </Seccion>
          <Seccion titulo={FICHA.favoritas}>
            {f.favoritas.length === 0 ? (
              <p className="text-mut">{FICHA.sinFavoritas}</p>
            ) : (
              <ul className="space-y-1">
                {f.favoritas.map((x) => (
                  <li key={x.proveedorId}>{x.nombre}</li>
                ))}
              </ul>
            )}
          </Seccion>
          <Seccion titulo={FICHA.fijas}>
            {f.limpiezasFijas.length === 0 ? (
              <p className="text-mut">{FICHA.sinFijas}</p>
            ) : (
              <ul className="space-y-2">
                {f.limpiezasFijas.map((x) => (
                  <li key={x.id}>
                    <p className="font-semibold">
                      {x.casa} · {x.frecuencia === 'semanal' ? FICHA.semanal : FICHA.quincenal}
                    </p>
                    <p className="text-[13px] text-mut">
                      {etiquetaTurno(x.turno)} · {FICHA.proxima(formatoFechaServicio(x.proximaFecha))}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>
        </aside>
      </div>
    </div>
  )
}
