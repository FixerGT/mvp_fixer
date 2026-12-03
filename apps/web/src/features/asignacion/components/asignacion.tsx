'use client'

import { FIXO_CONFIG, formatoTelefono, modoDe, puede, type Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { BotonPanel, ErrorEnLinea, Pendiente, Seccion } from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { useVerificacionHogar } from '@/features/direccion/hooks/use-verificacion-hogar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { OfrecerServicio } from './ofrecer'
import {
  etiquetaDisponibilidad,
  opcionesAsignacion,
  type Disponibilidad,
} from '../model/disponibilidad'

const COLOR: Record<Disponibilidad['tipo'], string> = {
  asignado: 'bg-anil-l text-anil-d',
  disponible: 'bg-ok-l text-ok',
  ocupado: 'bg-coral-l text-coral-d',
  fuera_de_zona: 'bg-soft text-mut',
  inactivo: 'bg-soft text-mut',
}

/** Asignar a alguien del equipo sin choques de horario. Solo se elige a quien está disponible. */
export function Asignacion({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [elegido, setElegido] = useState<string | null>(null)
  const [cambiando, setCambiando] = useState(false)

  const verificacionCasa = useVerificacionHogar(s.hogarId)
  // La regla de la casa verificada la decide el dominio; aquí solo se le pasa el dato.
  const permiso = puede(
    s,
    'asignar',
    actor.tipo,
    FIXO_CONFIG,
    verificacionCasa === undefined ? {} : { hogarVerificado: verificacionCasa !== null },
  )
  const asignado = proveedores?.find((p) => p.id === s.proveedorId) ?? null
  const enAsignacion = s.estado === 'confirmada' || s.estado === 'asignada'

  if (!proveedores || !solicitudes) {
    return (
      <Seccion id="asignacion" titulo="Asignación">
        <Pendiente>Cargando equipo…</Pendiente>
      </Seccion>
    )
  }

  const resumen = asignado && (
    <p>
      Asignada a <strong className="font-semibold">{asignado.nombre}</strong>{' '}
      <span className="text-mut">· {formatoTelefono(asignado.telefono)}</span>
    </p>
  )

  if (!enAsignacion) {
    return (
      <Seccion id="asignacion" titulo="Asignación">
        {resumen ??
          (s.estado === 'cancelada' ? (
            <Pendiente>Sin asignar.</Pendiente>
          ) : (
            <Pendiente>
              Se asigna cuando el cliente confirme la cotización y el pago esté verificado.
            </Pendiente>
          ))}
      </Seccion>
    )
  }

  const mostrarLista = s.estado === 'confirmada' || cambiando
  // En «Fixer elige» lo principal es ofrecer; asignar directo queda de respaldo.
  const ofrecer = modoDe(s) === 'rapido' && s.estado === 'confirmada'
  const asignarPrincipal = principal && !ofrecer
  const opciones = opcionesAsignacion(proveedores, s, solicitudes)
  const elegidoNombre = proveedores.find((p) => p.id === elegido)?.nombre

  async function asignar() {
    if (!elegido || !elegidoNombre) return
    const ok = await ejecutar(
      { tipo: 'asignar', proveedorId: elegido },
      `Asignaste a ${elegidoNombre}.`,
    )
    if (ok) {
      setElegido(null)
      setCambiando(false)
    }
  }

  return (
    <Seccion
      id="asignacion"
      titulo="Asignación"
      acciones={
        s.estado === 'asignada' && permiso.ok ? (
          <BotonPanel
            variante="fantasma"
            onClick={() => setCambiando((v) => !v)}
            aria-expanded={cambiando}
          >
            {cambiando ? 'No cambiar' : 'Cambiar persona'}
          </BotonPanel>
        ) : undefined
      }
    >
      {resumen}
      {s.cambioPersona && s.estado === 'asignada' && (
        <p className="mb-3 rounded-control bg-sol-l px-3 py-2 font-medium text-sol-d">
          El cliente pidió otra persona: «{s.cambioPersona.motivo}»
        </p>
      )}
      <OfrecerServicio
        s={s}
        proveedores={proveedores}
        principal={principal && !s.ofrecimiento}
        hogarVerificado={verificacionCasa === undefined ? undefined : verificacionCasa !== null}
      />
      {!permiso.ok && (
        <p className="mb-3 rounded-control bg-sol-l px-3 py-2 font-medium text-sol-d">
          {permiso.error.mensaje}
        </p>
      )}
      {mostrarLista && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void asignar()
          }}
          className={resumen ? 'mt-3' : ''}
        >
          <fieldset disabled={!permiso.ok || ocupado}>
            <legend className="mb-2 text-mut">
              Quién está libre para esta fecha y turno. Solo puedes elegir a quien aparece como
              disponible.
            </legend>
            <ul className="divide-y divide-line rounded-control border border-line">
              {opciones.map(({ proveedor: p, disp }) => {
                const elegible = disp.tipo === 'disponible'
                return (
                  <li key={p.id}>
                    <label
                      className={`flex items-center gap-3 px-3 py-2 ${elegible ? 'cursor-pointer hover:bg-soft' : 'cursor-not-allowed'} ${elegido === p.id ? 'bg-anil-l' : ''}`}
                    >
                      <input
                        type="radio"
                        name={`proveedor-${s.id}`}
                        value={p.id}
                        checked={elegido === p.id}
                        disabled={!elegible}
                        onChange={() => setElegido(p.id)}
                        className="h-4 w-4 accent-anil"
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block font-semibold ${elegible ? '' : 'text-mut'}`}>
                          {p.nombre}
                        </span>
                        <span className="block truncate text-[12.5px] text-mut">
                          {formatoTelefono(p.telefono)}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold ${COLOR[disp.tipo]}`}
                      >
                        {etiquetaDisponibilidad(disp)}
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>
          <ErrorEnLinea>{error}</ErrorEnLinea>
          <div className="mt-3 flex justify-end">
            <BotonPanel
              type="submit"
              variante={asignarPrincipal ? 'principal' : 'secundario'}
              disabled={!elegido || !permiso.ok || ocupado}
            >
              {elegidoNombre ? `Asignar a ${elegidoNombre}` : 'Elige a una persona'}
            </BotonPanel>
          </div>
        </form>
      )}
    </Seccion>
  )
}
