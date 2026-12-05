'use client'

import { formatoQ, type ServicioCatalogo } from '@fixer/domain'
import { useId, useState } from 'react'
import { leerMonto } from '@/features/cotizacion/model/monto'
import {
  BotonPanel,
  Dialogo,
  ErrorEnLinea,
  PieAcciones,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useConsulta } from '@/shared/lib/repositorio'
import { nuevoId, useGuardar } from '../hooks/use-guardar'

/** Catálogo de servicios. El precio "desde" queda pendiente hasta que FIXO lo confirme. */
export function Servicios() {
  const servicios = useConsulta('servicios', (r) => r.listarServicios())
  const [editando, setEditando] = useState<ServicioCatalogo | 'nuevo' | null>(null)
  const { guardar, ocupado } = useGuardar()

  return (
    <Seccion
      id="servicios"
      titulo="Catálogo de servicios"
      acciones={<BotonPanel onClick={() => setEditando('nuevo')}>Nuevo servicio</BotonPanel>}
    >
      {!servicios ? (
        <p className="text-mut">Cargando…</p>
      ) : (
        <ul className="divide-y divide-line">
          {servicios.map((s) => (
            <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${s.activo ? '' : 'text-mut'}`}>
                  {s.nombre}
                  {!s.activo && <span className="ml-2 text-[12px] font-normal">(inactivo)</span>}
                </p>
                <p className="text-mut">{s.descripcion}</p>
                <p className="mt-0.5 text-[12.5px]">
                  Desde:{' '}
                  {s.precioDesdeCentavos === null ? (
                    <span className="rounded-full bg-sol-l px-2 py-0.5 font-semibold text-sol-d">
                      Pendiente de FIXO
                    </span>
                  ) : (
                    <strong className="font-semibold tabular-nums">
                      {formatoQ(s.precioDesdeCentavos)}
                    </strong>
                  )}
                </p>
              </div>
              <div className="flex gap-1.5">
                <BotonPanel
                  variante="fantasma"
                  onClick={() => setEditando(s)}
                  aria-label={`Editar ${s.nombre}`}
                >
                  Editar
                </BotonPanel>
                <BotonPanel
                  disabled={ocupado}
                  aria-label={`${s.activo ? 'Desactivar' : 'Activar'} ${s.nombre}`}
                  onClick={() =>
                    guardar(
                      (r, a) => r.guardarServicio({ ...s, activo: !s.activo }, a),
                      `${s.nombre} quedó ${s.activo ? 'inactivo' : 'activo'}.`,
                    )
                  }
                >
                  {s.activo ? 'Desactivar' : 'Activar'}
                </BotonPanel>
              </div>
            </li>
          ))}
        </ul>
      )}
      <FormularioServicio
        key={editando === 'nuevo' ? 'nuevo' : (editando?.id ?? 'cerrado')}
        servicio={editando === 'nuevo' ? null : editando}
        abierto={editando !== null}
        alCerrar={() => setEditando(null)}
      />
    </Seccion>
  )
}

function FormularioServicio({
  servicio,
  abierto,
  alCerrar,
}: {
  servicio: ServicioCatalogo | null
  abierto: boolean
  alCerrar: () => void
}) {
  const { guardar, error, setError, ocupado } = useGuardar()
  const [nombre, setNombre] = useState(servicio?.nombre ?? '')
  const [descripcion, setDescripcion] = useState(servicio?.descripcion ?? '')
  const [precio, setPrecio] = useState(
    servicio?.precioDesdeCentavos != null ? (servicio.precioDesdeCentavos / 100).toFixed(2) : '',
  )
  const [activo, setActivo] = useState(servicio?.activo ?? true)
  const idNombre = useId()
  const idDesc = useId()
  const idPrecio = useId()

  return (
    <Dialogo
      abierto={abierto}
      alCerrar={alCerrar}
      titulo={servicio ? `Editar ${servicio.nombre}` : 'Nuevo servicio'}
    >
      <form
        noValidate
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          if (nombre.trim().length < 2) return setError('Escribe el nombre del servicio.')
          let centavos: number | null = null
          if (precio.trim()) {
            centavos = leerMonto(precio)
            if (centavos === null) return setError('Escribe un precio válido o déjalo vacío.')
          }
          const s: ServicioCatalogo = {
            id: servicio?.id ?? nuevoId('servicio'),
            oficio: servicio?.oficio ?? 'limpieza',
            nombre: nombre.trim(),
            descripcion: descripcion.trim(),
            precioDesdeCentavos: centavos,
            activo,
            tipo: servicio?.tipo ?? 'base',
            minutosMinimos: servicio?.minutosMinimos ?? 180,
          }
          if (
            await guardar(
              (r, a) => r.guardarServicio(s, a),
              servicio ? 'Servicio actualizado.' : 'Servicio agregado.',
            )
          )
            alCerrar()
        }}
      >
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
          <label htmlFor={idDesc} className={claseEtiqueta}>
            Descripción
          </label>
          <textarea
            id={idDesc}
            rows={2}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            maxLength={300}
            className={claseCampo}
          />
        </div>
        <div>
          <label htmlFor={idPrecio} className={claseEtiqueta}>
            Precio desde (Q, opcional)
          </label>
          <input
            id={idPrecio}
            inputMode="decimal"
            value={precio}
            onChange={(e) => setPrecio(e.target.value)}
            placeholder="Vacío = Pendiente de FIXO"
            aria-describedby={`${idPrecio}-ayuda`}
            className={`${claseCampo} tabular-nums`}
          />
          <p id={`${idPrecio}-ayuda`} className="mt-1 text-[12px] text-mut">
            Déjalo vacío mientras FIXO no confirme el tarifario.
          </p>
        </div>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={activo}
            onChange={(e) => setActivo(e.target.checked)}
            className="h-4 w-4 accent-anil"
          />
          Activo (se ofrece a los clientes)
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
