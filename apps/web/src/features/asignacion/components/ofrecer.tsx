'use client'

import { FIXO_CONFIG, formatoFechaHora, modoDe, puede, type Proveedor, type Solicitud } from '@fixer/domain'
import { BotonPanel, ErrorEnLinea, Pendiente } from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { PerfilPersona } from '@/shared/ui/perfil-persona'

const RESULTADO = { aceptado: 'Aceptó', rechazado: 'No pudo', vencido: 'No respondió' } as const

/**
 * «Fixer elige» en el panel: a quién ofrecerle el servicio (favorita primero, luego por
 * calificación), si está esperando respuesta y qué respondieron las anteriores.
 * Asignar directo sigue abajo, como respaldo.
 */
export function OfrecerServicio({
  s,
  proveedores,
  principal,
  hogarVerificado,
}: {
  s: Solicitud
  proveedores: Proveedor[]
  principal: boolean
  hogarVerificado: boolean | undefined
}) {
  const { actor } = usePanel()
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const enRapido = modoDe(s) === 'rapido' && s.estado === 'confirmada'
  const candidatas = useConsulta(enRapido ? `candidatas:${s.id}:${s.actualizadaEn}` : 'candidatas:off', async (r) => {
    if (!enRapido) return []
    const res = await r.candidatasParaOfrecer(s.id, actor)
    return res.ok ? res.valor : []
  })
  if (!enRapido) return null

  const nombre = (id: string) => proveedores.find((p) => p.id === id)?.nombre ?? 'alguien'
  const permiso = puede(
    s,
    'ofrecer_servicio',
    actor.tipo,
    FIXO_CONFIG,
    hogarVerificado === undefined ? {} : { hogarVerificado },
  )
  const respuestas = s.ofrecimientos ?? []
  const primera = candidatas?.[0]

  return (
    <div className="mb-4 rounded-control border border-line p-3">
      <p className="font-semibold">Fixer elige</p>
      {s.ofrecimiento ? (
        <p className="mt-1">
          Ofrecido a <strong className="font-semibold">{nombre(s.ofrecimiento.proveedorId)}</strong>.{' '}
          <span className="text-mut">Responde antes del {formatoFechaHora(s.ofrecimiento.venceEn)}.</span>
        </p>
      ) : candidatas === undefined ? (
        <Pendiente>Buscando a quién ofrecer…</Pendiente>
      ) : candidatas.length === 0 ? (
        <Pendiente>No hay nadie libre en esa zona y turno. Asigna a mano.</Pendiente>
      ) : (
        <>
          <ul className="mt-2 space-y-2" aria-label="Candidatas en orden">
            {candidatas.slice(0, 3).map((c) => (
              <li key={c.perfil.id}>
                <PerfilPersona perfil={c.perfil} tamano="compacto" distintivo={c.favorita ? 'Favorita del cliente' : undefined} />
              </li>
            ))}
          </ul>
          {!permiso.ok && <p className="mt-2 text-mut">{permiso.error.mensaje}</p>}
          {primera && (
            <div className="mt-3 flex justify-end">
              <BotonPanel
                variante={principal ? 'principal' : 'secundario'}
                disabled={!permiso.ok || ocupado}
                onClick={() =>
                  void ejecutar(
                    { tipo: 'ofrecer_servicio', proveedorId: primera.perfil.id },
                    `Le ofreciste el servicio a ${primera.perfil.nombrePila}.`,
                  )
                }
              >
                Ofrecer a {primera.perfil.nombrePila}
              </BotonPanel>
            </div>
          )}
        </>
      )}
      {respuestas.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-line pt-2 text-[12.5px] text-mut">
          {respuestas.map((r) => (
            <li key={`${r.proveedorId}-${r.ofrecidoEn}`}>
              {nombre(r.proveedorId)}: {RESULTADO[r.resultado]}
              {r.motivo ? ` · «${r.motivo}»` : ''}
            </li>
          ))}
        </ul>
      )}
      <ErrorEnLinea>{error}</ErrorEnLinea>
    </div>
  )
}
