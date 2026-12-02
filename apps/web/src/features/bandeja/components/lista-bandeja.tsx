'use client'

import { ETIQUETA_ESTADO, ETIQUETA_MODO, hoyEnGuatemala, modoDe, nombreMunicipio, turno, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { useId, useState } from 'react'
import { IconoBuscar, IconoReloj } from '@/features/panel-shell/components/iconos'
import { TipoRegistro } from '@/features/panel-shell/components/tipo-registro'
import { EstadoChip, FilaConScroll, claseBotonPanel } from '@/features/panel-shell/components/ui'
import { ChipPorTelefono } from '@/features/solicitud-equipo/components/chip-por-telefono'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { clienteDe, useMapaClientes } from '@/features/panel-shell/hooks/use-clientes'
import { nombreServicio, useServicios } from '@/features/panel-shell/hooks/use-panel'
import { servicioBaseId } from '@/shared/lib/solicitud-vista'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import {
  ETIQUETA_FECHA,
  FILTROS,
  FILTROS_FECHA,
  contarPorFiltro,
  cumpleFiltro,
  cumpleFiltroFecha,
  fechaCorta,
  haceCuanto,
  nivelEspera,
  normalizarBusqueda,
  type Filtro,
  type NivelEspera,
} from '../model/bandeja'

const ETIQUETA_FILTRO = (f: Filtro) =>
  f === 'activas' ? 'Activas' : f === 'todas' ? 'Todas' : ETIQUETA_ESTADO[f]

/** Bandeja: solicitudes de la más antigua a la más nueva, con filtros y búsqueda. */
export function ListaBandeja({
  seleccionada,
  esTitulo,
  filtroUrl,
}: {
  seleccionada?: string
  esTitulo: boolean
  /** Filtro que pide el enlace (p. ej. desde el resumen). Al cambiar, se aplica. */
  filtroUrl?: Filtro
}) {
  const [filtro, setFiltro] = useState<Filtro>(filtroUrl ?? 'activas')
  const [filtroUrlPrevio, setFiltroUrlPrevio] = useState(filtroUrl)
  if (filtroUrl !== filtroUrlPrevio) {
    setFiltroUrlPrevio(filtroUrl)
    if (filtroUrl) setFiltro(filtroUrl)
  }
  const [texto, setTexto] = useState('')
  const [fecha, setFecha] = useState<(typeof FILTROS_FECHA)[number]>('cualquiera')
  const busqueda = normalizarBusqueda(texto)
  const solicitudes = useConsulta(`bandeja:${busqueda}`, (r) =>
    r.listarSolicitudes({ texto: busqueda || undefined }),
  )
  const servicios = useServicios()
  const mapaClientes = useMapaClientes()
  const ahora = useAhora()
  const hoy = hoyEnGuatemala(ahora)
  const idBusqueda = useId()
  const Titulo = esTitulo ? 'h1' : 'h2'

  const conteo = solicitudes ? contarPorFiltro(solicitudes) : null
  const visibles = solicitudes?.filter(
    (s) => cumpleFiltro(s, filtro) && cumpleFiltroFecha(s, fecha, hoy),
  )

  const filtrosActivos =
    (filtro !== 'activas' ? 1 : 0) + (texto.trim() ? 1 : 0) + (fecha !== 'cualquiera' ? 1 : 0)

  return (
    <div className="flex min-h-0 flex-col bg-white lg:h-full" data-tour="lista-solicitudes">
      <div className="space-y-2.5 border-b border-line px-4 pt-4 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <Titulo className="font-ui text-[18px] font-semibold tracking-normal">Solicitudes</Titulo>
            <p className="text-[12px] text-mut">
              La más antigua primero
              {filtrosActivos > 0 ? ` · ${visibles?.length ?? 0} con filtro` : ''}
            </p>
          </div>
          <Link href="/panel/solicitudes/nueva" className={claseBotonPanel('secundario', 'min-h-11 lg:min-h-9')}>
            <span aria-hidden>+</span>
            Nueva solicitud
          </Link>
        </div>
        <div role="search" className="relative">
          <label htmlFor={idBusqueda} className="sr-only">
            Buscar por código, nombre, teléfono o dirección
          </label>
          <IconoBuscar
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mut"
            width={16}
            height={16}
          />
          <input
            id={idBusqueda}
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Código, nombre, teléfono o dirección"
            className="h-11 w-full rounded-full border border-line bg-soft pr-3 pl-9 lg:h-9 text-[13.5px] placeholder:text-mut focus-visible:bg-white"
          />
        </div>
        <FilaConScroll role="group" aria-label="Filtrar por estado">
          {FILTROS.map((f) => {
            const activo = filtro === f
            return (
              <button
                key={f}
                type="button"
                aria-pressed={activo}
                onClick={() => setFiltro(f)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold ${
                  activo ? 'bg-anil text-white' : 'bg-soft text-mut hover:text-ink'
                }`}
              >
                {ETIQUETA_FILTRO(f)}
                <span
                  className={`rounded-full px-1.5 text-[11.5px] tabular-nums ${activo ? 'bg-white/20' : 'bg-white'}`}
                >
                  {conteo?.[f] ?? '·'}
                </span>
              </button>
            )
          })}
        </FilaConScroll>
        <FilaConScroll role="group" aria-label="Filtrar por fecha de servicio">
          {(['hoy', '7d', '30d'] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={fecha === f}
              onClick={() => setFecha(fecha === f ? 'cualquiera' : f)}
              className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-[12px] font-semibold ${
                fecha === f ? 'bg-ink text-white' : 'bg-soft text-mut hover:text-ink'
              }`}
            >
              {ETIQUETA_FECHA[f]}
            </button>
          ))}
          {fecha !== 'cualquiera' && (
            <button
              type="button"
              onClick={() => setFecha('cualquiera')}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-anil-l px-3 text-[12px] font-semibold text-anil-d"
            >
              Fecha: {ETIQUETA_FECHA[fecha]}
              <span aria-hidden>×</span>
            </button>
          )}
        </FilaConScroll>
      </div>

      <p className="sr-only" aria-live="polite">
        {visibles ? `${visibles.length} solicitudes` : ''}
      </p>

      {!visibles ? (
        <p className="p-4 text-mut">Cargando solicitudes…</p>
      ) : visibles.length === 0 ? (
        <Vacio
          titulo={texto ? 'Sin resultados' : 'Nada por aquí'}
          texto={
            texto
              ? 'No encontramos solicitudes con esa búsqueda.'
              : 'No hay solicitudes con este filtro.'
          }
        />
      ) : (
        <ul className="min-h-0 flex-1 lg:overflow-y-auto" aria-label="Solicitudes">
          {visibles.map((s) => (
            <FilaSolicitud
              key={s.id}
              s={s}
              actual={s.id === seleccionada}
              nombre={clienteDe(mapaClientes, s.clienteId)?.nombre ?? 'Cliente'}
              servicio={nombreServicio(servicioBaseId(s, servicios), servicios)}
              espera={haceCuanto(s.actualizadaEn, ahora)}
              nivel={nivelEspera(s, ahora)}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

const COLOR_ESPERA: Record<NivelEspera, string> = {
  normal: 'text-mut',
  atencion: 'text-sol-d font-semibold',
  urgente: 'text-coral-d font-semibold',
}

function FilaSolicitud({
  s,
  actual,
  nombre,
  servicio,
  espera,
  nivel,
}: {
  s: Solicitud
  actual: boolean
  nombre: string
  servicio: string
  espera: string
  nivel: NivelEspera
}) {
  const zona = s.zona ?? s.hogarSnapshot.zona
  const mun = s.municipioId ?? s.hogarSnapshot.municipioId
  const lugar = `${nombreMunicipio(mun)}${zona ? `, zona ${zona}` : ''}`
  return (
    <li className="border-b border-line">
      <Link
        href={`/panel/solicitud/${s.id}`}
        aria-current={actual ? 'page' : undefined}
        className={`relative block px-4 py-2.5 outline-offset-[-3px] hover:bg-soft ${actual ? 'bg-anil-l hover:bg-anil-l' : ''}`}
      >
        {nivel !== 'normal' && (
          <span
            aria-hidden
            className={`absolute inset-y-0 left-0 w-1 ${nivel === 'urgente' ? 'bg-coral' : 'bg-sol'}`}
          />
        )}
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate font-semibold">{nombre}</span>
          <span
            className={`inline-flex shrink-0 items-center gap-1 text-[12px] tabular-nums ${COLOR_ESPERA[nivel]}`}
          >
            <IconoReloj width={13} height={13} />
            <span className="sr-only">
              {nivel === 'urgente'
                ? 'Urgente. '
                : nivel === 'atencion'
                  ? 'Requiere atención. '
                  : ''}
              Último movimiento
            </span>
            {espera}
          </span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <TipoRegistro tipo="solicitud" codigo={s.codigo} tamano="compacto" />
          <ChipPorTelefono s={s} />
          <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${modoDe(s) === 'ofertas' ? 'bg-sol-l text-sol-d' : 'bg-soft text-mut'}`}>
            {ETIQUETA_MODO[modoDe(s)]}
          </span>
          {s.publicacion?.resultado === 'sin_ofertas' && s.estado === 'solicitada' && (
            <span className="rounded-full bg-coral-l px-2 py-0.5 text-[11.5px] font-semibold text-coral-d">Nadie ofertó</span>
          )}
        </span>
        <span className="mt-0.5 flex items-center justify-between gap-2">
          <span className="truncate text-mut">{servicio}</span>
          <EstadoChip estado={s.estado} />
        </span>
        <span className="mt-0.5 block truncate text-[12.5px] text-mut">
          {lugar} · {fechaCorta(s.fecha)} · {turno(s.turno).nombre}
        </span>
      </Link>
    </li>
  )
}
