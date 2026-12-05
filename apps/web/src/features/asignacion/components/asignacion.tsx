'use client'

import { FIXO_CONFIG, formatoTelefono, modoDe, puede, type Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { BotonPanel, ErrorEnLinea, Pendiente, Seccion } from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { useVerificacionHogar } from '@/features/direccion/hooks/use-verificacion-hogar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { sugeridaDe, useSugerencias } from '../hooks/use-sugerencias'
import { sugerenciasLocales } from '../model/sugerencias'
import { ListaSugerencias } from './lista-sugerencias'
import { OfrecerServicio } from './ofrecer'

/**
 * Asignar a alguien del personal. La lista viene ordenada por el puntaje del dominio
 * (disponibilidad, horario, calificación, favorita y carga del día) y la sugerida queda elegida:
 * asignarla es un solo toque.
 */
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
  const mostrarLista = enAsignacion && (s.estado === 'confirmada' || cambiando)
  const remotas = useSugerencias(s, mostrarLista)

  if (!proveedores || !solicitudes || (mostrarLista && remotas === undefined)) {
    return (
      <Seccion id="asignacion" titulo="Asignación">
        <Pendiente>Cargando personal…</Pendiente>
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

  // En «Fixer elige» lo principal es ofrecer; asignar directo queda de respaldo.
  const ofrecer = modoDe(s) === 'rapido' && s.estado === 'confirmada'
  const asignarPrincipal = principal && !ofrecer
  // Si el servidor aún no calcula las sugerencias, el mismo cálculo del dominio aquí.
  const sugerencias = remotas ?? sugerenciasLocales(s, proveedores, solicitudes)
  const sugerida = sugeridaDe(sugerencias)
  const elegidoId = elegido ?? sugerida?.proveedorId ?? null
  const elegida = sugerencias.find((x) => x.proveedorId === elegidoId) ?? null

  async function asignar() {
    if (!elegida) return
    const ok = await ejecutar({ tipo: 'asignar', proveedorId: elegida.proveedorId }, `Asignaste a ${elegida.nombre}.`)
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
              Ordenadas por disponibilidad, horario, calificación, favorita y carga del día. La
              sugerida ya está elegida.
            </legend>
            <ListaSugerencias
              sugerencias={sugerencias}
              elegido={elegidoId}
              onElegir={setElegido}
              nombre={`proveedor-${s.id}`}
            />
          </fieldset>
          {elegida && !elegida.apta && (
            <p className="mt-2 rounded-control bg-sol-l px-3 py-2 text-[13px] font-medium text-sol-d">
              {elegida.nombre} no trabaja ese día o turno según su disponibilidad. Confírmalo con
              ella antes de asignar.
            </p>
          )}
          <ErrorEnLinea>{error}</ErrorEnLinea>
          <div className="mt-3 flex justify-end">
            <BotonPanel
              type="submit"
              variante={asignarPrincipal ? 'principal' : 'secundario'}
              disabled={!elegida || !permiso.ok || ocupado}
              aria-keyshortcuts="A"
            >
              {elegida ? `Asignar a ${elegida.nombre}` : 'Elige a una persona'}
            </BotonPanel>
          </div>
        </form>
      )}
    </Seccion>
  )
}
