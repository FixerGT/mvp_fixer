'use client'

import { etiquetaTurno, formatoFechaServicio, type Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { BotonPanel, Dialogo, ErrorEnLinea, Pendiente, PieAcciones } from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { useConsulta } from '@/shared/lib/repositorio'
import { sugeridaDe, useSugerencias } from '../hooks/use-sugerencias'
import { sugerenciasLocales } from '../model/sugerencias'
import { ListaSugerencias } from './lista-sugerencias'

/**
 * Asignar o reasignar sin salir de la vista (calendario, bandeja). Usa el mismo puntaje que el
 * detalle y la acción `asignar` del dominio; si la regla no lo permite, se muestra su motivo.
 */
export function AsignarDialogo({ s, alCerrar }: { s: Solicitud; alCerrar: () => void }) {
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const remotas = useSugerencias(s)
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [elegido, setElegido] = useState<string | null>(null)

  const listo = proveedores && solicitudes && remotas !== undefined
  const sugerencias = listo ? (remotas ?? sugerenciasLocales(s, proveedores, solicitudes)) : []
  const sugerida = sugeridaDe(sugerencias)
  const elegidoId = elegido ?? sugerida?.proveedorId ?? null
  const elegida = sugerencias.find((x) => x.proveedorId === elegidoId) ?? null
  const reasignar = s.estado === 'asignada'

  async function asignar() {
    if (!elegida) return
    const ok = await ejecutar(
      { tipo: 'asignar', proveedorId: elegida.proveedorId },
      `${reasignar ? 'Reasignaste' : 'Asignaste'} ${s.codigo} a ${elegida.nombre}.`,
    )
    if (ok) alCerrar()
  }

  return (
    <Dialogo
      abierto
      alCerrar={alCerrar}
      titulo={`${reasignar ? 'Reasignar' : 'Asignar'} ${s.codigo}`}
      descripcion={`${formatoFechaServicio(s.fecha)} · ${etiquetaTurno(s.turno)}`}
    >
      {!listo ? (
        <Pendiente>Cargando personal…</Pendiente>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void asignar()
          }}
        >
          <fieldset disabled={ocupado} className="max-h-[50vh] overflow-y-auto">
            <legend className="sr-only">Persona</legend>
            <ListaSugerencias
              sugerencias={sugerencias}
              elegido={elegidoId}
              onElegir={setElegido}
              nombre={`dialogo-${s.id}`}
              limite={6}
            />
          </fieldset>
          <ErrorEnLinea>{error}</ErrorEnLinea>
          <PieAcciones>
            <BotonPanel onClick={alCerrar}>Cancelar</BotonPanel>
            <BotonPanel type="submit" variante="principal" disabled={!elegida || ocupado}>
              {elegida ? `Asignar a ${elegida.nombre}` : 'Elige a una persona'}
            </BotonPanel>
          </PieAcciones>
        </form>
      )}
    </Dialogo>
  )
}
