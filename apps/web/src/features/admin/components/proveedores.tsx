'use client'

import {
  MUNICIPIOS,
  esTelefonoGT,
  formatoTelefono,
  nombreMunicipio,
  normalizarTelefono,
  turno,
  type MunicipioId,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import Link from 'next/link'
import { useId, useState, useMemo } from 'react'
import { IconoAtras } from '@/features/panel-shell/components/iconos'
import { fechaCorta } from '@/features/bandeja/model/bandeja'
import {
  BotonPanel,
  Dialogo,
  ErrorEnLinea,
  PieAcciones,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { nuevoId, useGuardar } from '../hooks/use-guardar'

/** Servicios por delante de una persona: asignados o en curso, por fecha. */
function proximos(p: Proveedor, solicitudes: readonly Solicitud[]) {
  return solicitudes
    .filter((s) => s.proveedorId === p.id && (s.estado === 'asignada' || s.estado === 'en_curso'))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.turno.localeCompare(b.turno))
}

export function Proveedores() {
  const { esAdmin } = usePanel()
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const { guardar, ocupado } = useGuardar()
  const [editando, setEditando] = useState<Proveedor | 'nuevo' | null>(null)
  const [seleccionada, setSeleccionada] = useState<string | null>(null)

  const activa = useMemo(
    () => proveedores?.find((p) => p.id === seleccionada) ?? null,
    [proveedores, seleccionada],
  )

  return (
    <div
      className="group/prov flex h-full min-h-0 flex-col overflow-hidden"
      data-tour="proveedores"
    >
      <div className="h-1 shrink-0 bg-sol" aria-hidden />
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-3 lg:px-5">
        <div>
          <p className="text-[12px] font-semibold text-sol-d">Proveedores</p>
          <h1 className="font-ui text-[18px] font-semibold text-ink">Directorio</h1>
        </div>
        {esAdmin && (
          <BotonPanel variante="principal" onClick={() => setEditando('nuevo')}>
            Nuevo proveedor
          </BotonPanel>
        )}
      </header>

      <p className="shrink-0 border-b border-line bg-sol-l px-4 py-2 text-[12.5px] text-sol-d lg:px-5">
        <strong className="font-semibold">
          Qué datos del personal se guardan: pendiente de confirmar con FIXO.
        </strong>{' '}
        Por ahora solo nombre, teléfono, municipios y si está activo.
        {!esAdmin && ' Solo un admin puede crear o editar.'}
      </p>

      {!proveedores || !solicitudes ? (
        <p className="p-4 text-mut">Cargando…</p>
      ) : proveedores.length === 0 ? (
        <Vacio
          titulo="Aún no hay proveedores"
          texto={esAdmin ? 'Agrega a la primera persona del equipo.' : 'Un admin puede agregarlos.'}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
          <ul
            className="min-h-0 flex-col overflow-y-auto border-line bg-white lg:flex lg:border-r max-lg:group-has-[[data-detalle-prov]]/prov:hidden"
            aria-label="Proveedores"
          >
            {proveedores.map((p) => {
              const prox = proximos(p, solicitudes)
              const actual = p.id === seleccionada
              return (
                <li key={p.id} className="border-b border-line">
                  <button
                    type="button"
                    onClick={() => setSeleccionada(p.id)}
                    aria-current={actual ? 'true' : undefined}
                    className={`block w-full px-4 py-3 text-left hover:bg-soft ${actual ? 'bg-sol-l' : ''}`}
                  >
                    <span className="flex items-center gap-2">
                      {p.foto && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.foto}
                          alt=""
                          className="size-8 rounded-full object-cover"
                        />
                      )}
                      <span className={`block font-semibold ${p.activo ? 'text-ink' : 'text-mut'}`}>
                        {p.nombre}
                      </span>
                    </span>
                    <span className="text-[12.5px] text-mut tabular-nums">
                      {formatoTelefono(p.telefono)}
                    </span>
                    <p className="mt-0.5 truncate text-[12px] text-mut">
                      {p.municipios.map(nombreMunicipio).join(', ')}
                    </p>
                    <p className="mt-1 text-[12px] text-mut">
                      {prox.length === 0
                        ? 'Sin servicios asignados'
                        : `${prox.length} ${prox.length === 1 ? 'servicio' : 'servicios'} por delante`}
                    </p>
                  </button>
                </li>
              )
            })}
          </ul>

          <section className="min-h-0 min-w-0 lg:h-full lg:overflow-y-auto">
            {activa ? (
              <div data-detalle-prov className="flex h-full min-h-0 flex-col bg-bg">
                <div className="flex shrink-0 items-center gap-2 border-b border-line bg-white px-3 py-2 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setSeleccionada(null)}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft"
                    aria-label="Volver a la lista"
                  >
                    <IconoAtras />
                  </button>
                  <span className="truncate font-semibold">{activa.nombre}</span>
                </div>
                <DetalleProveedor
                  p={activa}
                  solicitudes={solicitudes}
                  esAdmin={esAdmin}
                  ocupado={ocupado}
                  guardar={guardar}
                  onEditar={() => setEditando(activa)}
                />
              </div>
            ) : (
              <div className="grid h-full place-items-center max-lg:hidden">
                <Vacio
                  titulo="Elige una proveedora"
                  texto="Aquí ves municipios, situación y los servicios que tiene por delante."
                />
              </div>
            )}
          </section>
        </div>
      )}

      {esAdmin && (
        <FormularioProveedor
          key={editando === 'nuevo' ? 'nuevo' : (editando?.id ?? 'cerrado')}
          proveedor={editando === 'nuevo' ? null : editando}
          abierto={editando !== null}
          alCerrar={() => setEditando(null)}
        />
      )}
    </div>
  )
}

function DetalleProveedor({
  p,
  solicitudes,
  esAdmin,
  ocupado,
  guardar,
  onEditar,
}: {
  p: Proveedor
  solicitudes: readonly Solicitud[]
  esAdmin: boolean
  ocupado: boolean
  guardar: ReturnType<typeof useGuardar>['guardar']
  onEditar: () => void
}) {
  const prox = proximos(p, solicitudes)
  return (
    <div className="flex-1 space-y-4 overflow-y-auto p-4 lg:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          {p.foto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.foto} alt="" className="size-14 rounded-full object-cover" />
          )}
          <div>
            <h2 className="font-ui text-[18px] font-semibold text-ink">{p.nombre}</h2>
            <p className="mt-0.5 text-[13px] text-mut tabular-nums">{formatoTelefono(p.telefono)}</p>
            {p.identidadVerificadaEn && (
              <p className="mt-1 text-[12.5px] font-semibold text-ok">Identidad verificada</p>
            )}
            {p.reclamosPerdidos > 0 && (
              <p className="mt-0.5 text-[12.5px] text-coral-d">
                {p.reclamosPerdidos} reclamo{p.reclamosPerdidos === 1 ? '' : 's'} perdido
                {p.reclamosPerdidos === 1 ? '' : 's'}
              </p>
            )}
          </div>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${p.activo ? 'bg-ok-l text-ok' : 'bg-soft text-mut'}`}
        >
          {p.activo ? 'Activo' : 'Inactivo'}
        </span>
      </div>

      <section className="rounded-card border border-line bg-white p-4">
        <h3 className="font-semibold text-ink">Municipios que atiende</h3>
        <p className="mt-1 text-[13.5px] text-mut">{p.municipios.map(nombreMunicipio).join(', ')}</p>
      </section>

      <section className="rounded-card border border-line bg-white p-4">
        <h3 className="font-semibold text-ink">Próximos servicios</h3>
        {prox.length === 0 ? (
          <p className="mt-1 text-mut">Sin servicios asignados.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {prox.map((s) => (
              <li key={s.id} className="text-[13.5px]">
                <Link href={`/panel/solicitud/${s.id}`} className="font-semibold text-anil underline-offset-2 hover:underline">
                  {s.codigo}
                </Link>
                <span className="text-mut">
                  {' '}
                  · {fechaCorta(s.fecha)} · {turno(s.turno).nombre}
                  {s.estado === 'en_curso' ? ' · en curso' : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {esAdmin && (
        <div className="flex flex-wrap gap-2">
          <BotonPanel variante="secundario" onClick={onEditar}>
            Editar
          </BotonPanel>
          <BotonPanel
            disabled={ocupado}
            onClick={() =>
              guardar(
                (r, a) => r.guardarProveedor({ ...p, activo: !p.activo }, a),
                `${p.nombre} quedó ${p.activo ? 'inactivo' : 'activo'}.`,
              )
            }
          >
            {p.activo ? 'Desactivar' : 'Activar'}
          </BotonPanel>
        </div>
      )}
    </div>
  )
}

function FormularioProveedor({
  proveedor,
  abierto,
  alCerrar,
}: {
  proveedor: Proveedor | null
  abierto: boolean
  alCerrar: () => void
}) {
  const { guardar, error, setError, ocupado } = useGuardar()
  const [nombre, setNombre] = useState(proveedor?.nombre ?? '')
  const [telefono, setTelefono] = useState(proveedor ? formatoTelefono(proveedor.telefono) : '')
  const [municipios, setMunicipios] = useState<MunicipioId[]>(proveedor?.municipios ?? [])
  const [activo, setActivo] = useState(proveedor?.activo ?? true)
  const idNombre = useId()
  const idTel = useId()

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (nombre.trim().length < 2) return setError('Escribe el nombre.')
    if (!esTelefonoGT(telefono)) return setError('El teléfono debe tener 8 dígitos.')
    if (municipios.length === 0) return setError('Elige al menos un municipio.')
    const p: Proveedor = {
      id: proveedor?.id ?? nuevoId('p'),
      nombre: nombre.trim(),
      telefono: normalizarTelefono(telefono),
      municipios,
      activo,
      foto: proveedor?.foto ?? null,
      identidadVerificadaEn: proveedor?.identidadVerificadaEn ?? null,
      reclamosPerdidos: proveedor?.reclamosPerdidos ?? 0,
    }
    const ok = await guardar(
      (r, a) => r.guardarProveedor(p, a),
      proveedor ? `Cambios guardados para ${p.nombre}.` : `${p.nombre} quedó registrado.`,
    )
    if (ok) alCerrar()
  }

  return (
    <Dialogo
      abierto={abierto}
      alCerrar={alCerrar}
      titulo={proveedor ? `Editar a ${proveedor.nombre}` : 'Nuevo proveedor'}
      descripcion="Solo los datos mínimos. Qué más se guarda: pendiente de confirmar con FIXO."
    >
      <form onSubmit={enviar} noValidate className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={idNombre} className={claseEtiqueta}>
              Nombre
            </label>
            <input
              id={idNombre}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={80}
              required
              className={claseCampo}
            />
          </div>
          <div>
            <label htmlFor={idTel} className={claseEtiqueta}>
              Teléfono
            </label>
            <input
              id={idTel}
              type="tel"
              inputMode="numeric"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="5555 0000"
              required
              className={`${claseCampo} tabular-nums`}
            />
          </div>
        </div>
        <fieldset>
          <legend className={claseEtiqueta}>Municipios que atiende</legend>
          <div className="grid max-h-48 grid-cols-2 gap-x-3 gap-y-1 overflow-y-auto rounded-control border border-line p-2">
            {MUNICIPIOS.map((m) => (
              <label key={m.id} className="flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={municipios.includes(m.id)}
                  onChange={(e) =>
                    setMunicipios((prev) =>
                      e.target.checked ? [...prev, m.id] : prev.filter((x) => x !== m.id),
                    )
                  }
                  className="h-4 w-4 accent-anil"
                />
                {m.nombre}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={activo}
            onChange={(e) => setActivo(e.target.checked)}
            className="h-4 w-4 accent-anil"
          />
          Activo (se le puede asignar trabajo)
        </label>
        <ErrorEnLinea>{error}</ErrorEnLinea>
        <PieAcciones>
          <BotonPanel onClick={alCerrar}>Cancelar</BotonPanel>
          <BotonPanel type="submit" variante="principal" disabled={ocupado}>
            Guardar
          </BotonPanel>
        </PieAcciones>
      </form>
    </Dialogo>
  )
}
