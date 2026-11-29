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
import { useId, useState } from 'react'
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 lg:px-6" data-tour="proveedores">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-ui text-[20px] font-semibold tracking-normal">Proveedores</h1>
          <p className="mt-0.5 text-mut">
            Personas del equipo que hacen los servicios, dónde atienden y qué tienen por delante.
          </p>
        </div>
        {esAdmin && (
          <BotonPanel variante="principal" onClick={() => setEditando('nuevo')}>
            Nuevo proveedor
          </BotonPanel>
        )}
      </div>
      <p className="mt-3 rounded-control bg-sol-l px-3 py-2 text-sol-d">
        <strong className="font-semibold">
          Qué datos del personal se guardan: pendiente de confirmar con FIXO.
        </strong>{' '}
        Por ahora solo nombre, teléfono, municipios y si está activo.
        {!esAdmin && ' Solo un admin puede crear o editar.'}
      </p>

      {!proveedores || !solicitudes ? (
        <p className="mt-4 text-mut">Cargando…</p>
      ) : proveedores.length === 0 ? (
        <div className="mt-4 rounded-card border border-line bg-white">
          <Vacio
            titulo="Aún no hay proveedores"
            texto={
              esAdmin ? 'Agrega a la primera persona del equipo.' : 'Un admin puede agregarlos.'
            }
          />
        </div>
      ) : (
        <div className="mt-4 rounded-card border border-line bg-white max-md:border-0 max-md:bg-transparent">
          <table className="w-full border-collapse text-left max-md:block">
            <caption className="sr-only">Proveedores</caption>
            <thead className="border-b border-line text-[12px] text-mut max-md:sr-only">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Nombre
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Atiende
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Próximos servicios
                </th>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Situación
                </th>
                {esAdmin && (
                  <th scope="col" className="px-4 py-2 font-semibold">
                    <span className="sr-only">Acciones</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="max-md:block max-md:space-y-3 max-md:px-1 max-md:py-1">
              {proveedores.map((p) => {
                const prox = proximos(p, solicitudes)
                return (
                  <tr
                    key={p.id}
                    className="border-b border-line align-top last:border-0 max-md:block max-md:rounded-card max-md:border max-md:border-line max-md:bg-white max-md:p-4 max-md:shadow-sm"
                  >
                    <td className="px-4 py-2.5 max-md:block max-md:p-0">
                      <span className={`block font-semibold ${p.activo ? '' : 'text-mut'}`}>
                        {p.nombre}
                      </span>
                      <span className="text-[12.5px] text-mut tabular-nums">
                        {formatoTelefono(p.telefono)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 max-md:block max-md:p-0 max-md:pt-1">
                      <span className="md:hidden text-mut">Atiende: </span>
                      {p.municipios.map(nombreMunicipio).join(', ')}
                    </td>
                    <td className="px-4 py-2.5 max-md:block max-md:p-0 max-md:pt-1">
                      {prox.length === 0 ? (
                        <span className="text-mut">Sin servicios asignados</span>
                      ) : (
                        <ul className="space-y-0.5">
                          {prox.map((s) => (
                            <li key={s.id}>
                              <Link
                                href={`/panel/solicitud/${s.id}`}
                                className="font-semibold text-anil underline-offset-2 hover:underline"
                              >
                                {s.codigo}
                              </Link>{' '}
                              <span className="text-mut">
                                · {fechaCorta(s.fecha)} · {turno(s.turno).nombre}
                                {s.estado === 'en_curso' ? ' · en curso' : ''}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-4 py-2.5 max-md:inline-block max-md:p-0 max-md:pt-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${p.activo ? 'bg-ok-l text-ok' : 'bg-soft text-mut'}`}
                      >
                        {p.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    {esAdmin && (
                      <td className="px-4 py-2 whitespace-nowrap max-md:block max-md:p-0 max-md:pt-2">
                        <div className="flex gap-1.5 md:justify-end">
                          <BotonPanel
                            variante="fantasma"
                            onClick={() => setEditando(p)}
                            aria-label={`Editar a ${p.nombre}`}
                          >
                            Editar
                          </BotonPanel>
                          <BotonPanel
                            disabled={ocupado}
                            aria-label={`${p.activo ? 'Desactivar' : 'Activar'} a ${p.nombre}`}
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
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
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
