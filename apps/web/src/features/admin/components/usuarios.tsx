'use client'

import { esTelefonoGT, formatoTelefono, normalizarTelefono, type UsuarioInterno } from '@fixer/domain'
import { useId, useState } from 'react'
import { ETIQUETA_ROL } from '@/features/panel-shell/model/actor'
import {
  BotonPanel,
  Dialogo,
  ErrorEnLinea,
  PieAcciones,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { nuevoId, useGuardar } from '../hooks/use-guardar'

/** Personas del equipo FIXO que entran al panel, con su rol. */
export function Usuarios() {
  const { actor } = usePanel()
  const usuarios = useConsulta('usuarios', (r) => r.listarUsuarios())
  const [editando, setEditando] = useState<UsuarioInterno | 'nuevo' | null>(null)
  const { guardar, ocupado } = useGuardar()

  return (
    <Seccion
      id="usuarios"
      titulo="Usuarios"
      acciones={<BotonPanel onClick={() => setEditando('nuevo')}>Nuevo usuario</BotonPanel>}
    >
      {!usuarios ? (
        <p className="text-mut">Cargando…</p>
      ) : (
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Usuarios del panel</caption>
          <thead className="border-b border-line text-[12px] text-mut">
            <tr>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Nombre
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Teléfono
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Rol
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Situación
              </th>
              <th scope="col" className="py-2 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => {
              const yo = u.id === actor.id
              return (
                <tr key={u.id} className="border-b border-line last:border-0">
                  <td className="py-2 pr-3 font-semibold">
                    {u.nombre}
                    {yo && <span className="ml-1.5 text-[12px] font-normal text-mut">(tú)</span>}
                  </td>
                  <td className="py-2 pr-3 tabular-nums">{u.telefono ? formatoTelefono(u.telefono) : '—'}</td>
                  <td className="py-2 pr-3">{ETIQUETA_ROL[u.rol]}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${u.activo ? 'bg-ok-l text-ok' : 'bg-soft text-mut'}`}
                    >
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="py-1.5">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <BotonPanel
                        variante="fantasma"
                        onClick={() => setEditando(u)}
                        aria-label={`Editar a ${u.nombre}`}
                      >
                        Editar
                      </BotonPanel>
                      {!yo && (
                        <BotonPanel
                          disabled={ocupado}
                          aria-label={`${u.activo ? 'Desactivar' : 'Activar'} a ${u.nombre}`}
                          onClick={() =>
                            guardar(
                              (r, a) => r.guardarUsuario({ ...u, activo: !u.activo }, a),
                              `${u.nombre} quedó ${u.activo ? 'inactivo' : 'activo'}.`,
                            )
                          }
                        >
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </BotonPanel>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      <FormularioUsuario
        key={editando === 'nuevo' ? 'nuevo' : (editando?.id ?? 'cerrado')}
        usuario={editando === 'nuevo' ? null : editando}
        esYo={editando !== 'nuevo' && editando?.id === actor.id}
        abierto={editando !== null}
        alCerrar={() => setEditando(null)}
      />
    </Seccion>
  )
}

function FormularioUsuario({
  usuario,
  esYo,
  abierto,
  alCerrar,
}: {
  usuario: UsuarioInterno | null
  esYo: boolean
  abierto: boolean
  alCerrar: () => void
}) {
  const { guardar, error, setError, ocupado } = useGuardar()
  const [nombre, setNombre] = useState(usuario?.nombre ?? '')
  const [telefono, setTelefono] = useState(usuario?.telefono ? formatoTelefono(usuario.telefono) : '')
  const [rol, setRol] = useState<UsuarioInterno['rol']>(usuario?.rol ?? 'agente')
  const [activo, setActivo] = useState(usuario?.activo ?? true)
  const idNombre = useId()
  const idTelefono = useId()
  const idRol = useId()

  return (
    <Dialogo
      abierto={abierto}
      alCerrar={alCerrar}
      titulo={usuario ? `Editar a ${usuario.nombre}` : 'Nuevo usuario'}
      descripcion="Un agente atiende solicitudes. Un admin además maneja usuarios, catálogo y proveedores."
    >
      <form
        noValidate
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault()
          if (nombre.trim().length < 2) return setError('Escribe el nombre.')
          if (!esTelefonoGT(telefono)) return setError('Escribe un teléfono de Guatemala de 8 dígitos.')
          const u: UsuarioInterno = {
            id: usuario?.id ?? nuevoId('u'),
            nombre: nombre.trim(),
            telefono: normalizarTelefono(telefono),
            rol,
            activo,
          }
          if (
            await guardar(
              (r, a) => r.guardarUsuario(u, a),
              usuario ? 'Usuario actualizado.' : `${u.nombre} ya puede entrar.`,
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
          <label htmlFor={idTelefono} className={claseEtiqueta}>
            Teléfono
          </label>
          <input
            id={idTelefono}
            type="tel"
            inputMode="numeric"
            autoComplete="off"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            aria-describedby={`${idTelefono}-ayuda`}
            required
            className={claseCampo}
          />
          <p id={`${idTelefono}-ayuda`} className="mt-1 text-[12px] text-mut">
            Entra al panel con este teléfono y un código.
          </p>
        </div>
        <div>
          <label htmlFor={idRol} className={claseEtiqueta}>
            Rol
          </label>
          <select
            id={idRol}
            value={rol}
            disabled={esYo}
            aria-describedby={esYo ? `${idRol}-ayuda` : undefined}
            onChange={(e) => setRol(e.target.value as UsuarioInterno['rol'])}
            className={`${claseCampo} h-9 py-0`}
          >
            <option value="agente">Agente</option>
            <option value="admin">Admin</option>
          </select>
          {esYo && (
            <p id={`${idRol}-ayuda`} className="mt-1 text-[12px] text-mut">
              No puedes cambiar tu propio rol ni desactivarte.
            </p>
          )}
        </div>
        {!esYo && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
              className="h-4 w-4 accent-anil"
            />
            Activo (puede entrar al panel)
          </label>
        )}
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
