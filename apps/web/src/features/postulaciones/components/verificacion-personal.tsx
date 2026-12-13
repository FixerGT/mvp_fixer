'use client'

import {
  ETIQUETA_PUNTO,
  PUNTOS_VERIFICACION,
  REFERENCIAS_MINIMAS,
  avanceVerificacion,
  verificacionPersonalVacia,
  type Postulacion,
  type PuntoVerificacion,
} from '@fixer/domain'
import { useState } from 'react'
import { useGuardar } from '@/features/admin/hooks/use-guardar'
import { BotonPanel, ErrorEnLinea, Seccion, claseCampo } from '@/features/panel-shell/components/ui'

const ESTADO = { pendiente: 'Pendiente', aprobado: 'Aprobado', rechazado: 'Rechazado' } as const

/** Los 7 puntos que se revisan antes de aprobar a una persona. Sin los 7 no se puede aprobar. */
export function VerificacionPersonal({ postulacion: p }: { postulacion: Postulacion }) {
  const v = p.verificacion ?? verificacionPersonalVacia()
  const av = avanceVerificacion(v)
  const cerrada = p.etapa === 'aprobada' || p.etapa === 'rechazada'
  return (
    <Seccion titulo={`Verificación: ${av.aprobados} de ${av.total} puntos`} className="mt-4">
      <ul className="grid gap-2">
        {PUNTOS_VERIFICACION.map((punto) => (
          <Punto key={punto} postulacion={p} punto={punto} cerrada={cerrada} />
        ))}
      </ul>
    </Seccion>
  )
}

function Punto({ postulacion: p, punto, cerrada }: { postulacion: Postulacion; punto: PuntoVerificacion; cerrada: boolean }) {
  const reg = (p.verificacion ?? verificacionPersonalVacia())[punto]
  const { guardar, error, ocupado } = useGuardar()
  const [nota, setNota] = useState('')
  const [refs, setRefs] = useState(String(reg.referenciasConfirmadas ?? 0))
  const [abierto, setAbierto] = useState(false)
  const decidir = (estado: 'aprobado' | 'rechazado') =>
    guardar(
      (r, a) =>
        r.decidirVerificacionPersonal(
          p.id,
          punto,
          { estado, nota, ...(punto === 'referencias' ? { referenciasConfirmadas: Number(refs) || 0 } : {}) },
          a,
        ),
      estado === 'aprobado' ? 'Punto aprobado.' : 'Punto rechazado.',
    )
  return (
    <li className="rounded-control border border-line px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{ETIQUETA_PUNTO[punto]}</span>
        <span className={reg.estado === 'aprobado' ? 'font-semibold text-ok' : reg.estado === 'rechazado' ? 'font-semibold text-coral-d' : 'text-mut'}>
          {ESTADO[reg.estado]}
        </span>
      </div>
      {reg.nota && <p className="mt-1 text-mut">{reg.nota}</p>}
      {!cerrada && (
        <>
          {!abierto ? (
            <div className="mt-2">
              <BotonPanel variante="secundario" onClick={() => setAbierto(true)}>
                Revisar
              </BotonPanel>
            </div>
          ) : (
            <div className="mt-2 grid gap-2">
              {punto === 'referencias' && (
                <>
                  <label htmlFor={`refs-${p.id}`} className="text-[12.5px] font-semibold text-mut">
                    Referencias confirmadas (mínimo {REFERENCIAS_MINIMAS})
                  </label>
                  <input id={`refs-${p.id}`} inputMode="numeric" value={refs} onChange={(e) => setRefs(e.target.value)} className={claseCampo} />
                </>
              )}
              <label htmlFor={`nota-${p.id}-${punto}`} className="text-[12.5px] font-semibold text-mut">
                Nota (obligatoria si lo rechazas)
              </label>
              <input id={`nota-${p.id}-${punto}`} value={nota} onChange={(e) => setNota(e.target.value)} className={claseCampo} />
              <ErrorEnLinea>{error}</ErrorEnLinea>
              <div className="flex gap-2">
                <BotonPanel disabled={ocupado} onClick={async () => { if (await decidir('aprobado')) setAbierto(false) }}>
                  Aprobar
                </BotonPanel>
                <BotonPanel variante="peligro" disabled={ocupado} onClick={async () => { if (await decidir('rechazado')) setAbierto(false) }}>
                  Rechazar
                </BotonPanel>
              </div>
            </div>
          )}
        </>
      )}
    </li>
  )
}
