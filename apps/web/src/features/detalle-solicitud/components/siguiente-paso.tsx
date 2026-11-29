'use client'

import { FIXO_CONFIG, puede, type Solicitud, type TipoAccion } from '@fixer/domain'
import { useId } from 'react'
import { BotonPanel, ErrorEnLinea } from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { SECCION_DEL_PASO, describirPaso, type Paso } from '../model/siguiente-paso'

/** Acciones de operación que el panel puede disparar sin formulario extra (bloque D refina el flujo). */
const ACCIONES_ESTADO: ReadonlyArray<{ tipo: TipoAccion; texto: string; exito: string }> = [
  { tipo: 'registrar_llamada', texto: 'Registrar llamada de cierre', exito: 'Llamada registrada.' },
  { tipo: 'vencer_ventana', texto: 'Cerrar ventana de confirmación', exito: 'Ventana cerrada.' },
]

/**
 * Qué toca ahora y los cambios de estado (iniciar, finalizar, cerrar).
 * Si un cambio todavía no se puede, se ve el motivo que da la regla del negocio.
 */
export function SiguientePaso({ s, paso }: { s: Solicitud; paso: Paso | null }) {
  const { actor } = usePanel()
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const base = useId()
  const seccion = paso ? SECCION_DEL_PASO[paso] : undefined

  // Solo las acciones que corresponden al estado actual (las demás no aportan).
  const acciones = ACCIONES_ESTADO.map((a) => ({
    ...a,
    permiso: puede(s, a.tipo, actor.tipo, FIXO_CONFIG),
  })).filter(
    (a) =>
      a.permiso.ok ||
      (a.permiso.error.codigo !== 'ESTADO_INVALIDO' && a.permiso.error.codigo !== 'SIN_PERMISO'),
  )

  const terminado = paso === null
  return (
    <section
      aria-label="Siguiente paso"
      className={`rounded-card border px-4 py-3 ${terminado ? 'border-line bg-soft' : 'border-anil/30 bg-cielo'}`}
    >
      <p className="text-[12px] font-semibold text-anil-d">
        {terminado ? 'Estado' : 'Siguiente paso'}
      </p>
      <p className="mt-0.5 text-[14px] font-medium">
        {describirPaso(paso, s)}{' '}
        {seccion && (
          <a
            href={`#${seccion}`}
            className="font-semibold whitespace-nowrap text-anil underline-offset-2 hover:underline"
          >
            Ir ahí ↓
          </a>
        )}
      </p>
      {s.cancelacion && (
        <p className="mt-1 text-mut">
          Motivo: {s.cancelacion.motivo} · {s.cancelacion.por.nombre}
        </p>
      )}

      {acciones.length > 0 && (
        <div className="mt-3 flex flex-wrap items-start gap-3">
          {acciones.map((a) => {
            const ayuda = `${base}-${a.tipo}`
            return (
              <div key={a.tipo} className="flex flex-col gap-1">
                <BotonPanel
                  variante={paso === a.tipo ? 'principal' : 'secundario'}
                  aria-disabled={!a.permiso.ok || undefined}
                  aria-describedby={a.permiso.ok ? undefined : ayuda}
                  disabled={ocupado}
                  // Si no se puede, igual se intenta: la regla del negocio responde con el motivo.
                  onClick={() =>
                    ejecutar(
                      a.tipo === 'registrar_llamada'
                        ? { tipo: 'registrar_llamada', resultado: 'conforme', nota: '' }
                        : { tipo: 'vencer_ventana' },
                      a.exito,
                    )
                  }
                >
                  {a.texto}
                </BotonPanel>
                {!a.permiso.ok && (
                  <p id={ayuda} className="max-w-64 text-[12.5px] text-mut">
                    {a.permiso.error.mensaje}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}
      {/* El motivo ya se ve junto al botón: no se repite. */}
      <ErrorEnLinea>
        {acciones.some((a) => !a.permiso.ok && a.permiso.error.mensaje === error) ? null : error}
      </ErrorEnLinea>
    </section>
  )
}
