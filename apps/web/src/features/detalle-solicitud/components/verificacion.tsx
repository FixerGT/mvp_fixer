'use client'

import { formatoFechaHora, formatoQ, type Solicitud } from '@fixer/domain'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import {
  BotonPanel,
  Dialogo,
  Pendiente,
  Seccion,
} from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import type { HogarVisible } from '@fixer/domain'
import { repositorio } from '@/shared/lib/repositorio'
import { ETIQUETA_METODO_LLEGADA, metodoDeLlegada } from '@/features/llegada/model/llegada'

const ETIQUETA_CONFIANZA = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
} as const

const COLOR_CONFIANZA = {
  alta: 'bg-ok-l text-ok',
  media: 'bg-sol-l text-sol-d',
  baja: 'bg-coral-l text-coral-d',
} as const

function minutosEntre(a: string, b: string): number {
  return Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60_000))
}

/** Evidencia de llegada, trabajo y confirmación para decidir reclamos. */
export function VerificacionSolicitud({ s }: { s: Solicitud }) {
  const { actor } = usePanel()
  const v = s.verificacion
  const [direccion, setDireccion] = useState<HogarVisible['privado'] | 'cargando' | null>(null)
  const [errorDir, setErrorDir] = useState<string | null>(null)
  const abrirDireccion = useCallback(async () => {
    setDireccion('cargando')
    setErrorDir(null)
    const lector =
      actor.tipo === 'cliente' || actor.tipo === 'agente' || actor.tipo === 'admin' || actor.tipo === 'proveedor'
        ? { tipo: actor.tipo, id: actor.id }
        : { tipo: 'admin' as const, id: actor.id }
    const h = await repositorio().obtenerHogarPara(s.hogarId, s.id, lector)
    if (!h?.privado || typeof h.privado !== 'object' || !('direccion' in h.privado)) {
      setDireccion(null)
      setErrorDir('No pudimos mostrar la dirección ahora.')
      return
    }
    setDireccion(h.privado)
  }, [s.hogarId, s.id, actor])
  const [fotoGrande, setFotoGrande] = useState<string | null>(null)

  const duracion =
    v.llegada && v.salida
      ? `${minutosEntre(v.llegada.en, v.salida.en)} min`
      : null

  const fotos = useMemo(
    () => [...v.fotos].sort((a, b) => a.tomadaEn.localeCompare(b.tomadaEn)),
    [v.fotos],
  )

  if (!v.llegada && !v.salida && fotos.length === 0) {
    return (
      <Seccion id="verificacion" titulo="Verificación">
        <p className="text-mut">Aún no hay llegada ni fotos registradas.</p>
      </Seccion>
    )
  }

  return (
    <Seccion id="verificacion" titulo="Verificación">
      <dl className="space-y-3 text-[13.5px]">
        {v.llegada && (
          <Bloque label="Llegada">
            <ul className="space-y-1 text-ink">
              <li>
                Hora en el teléfono:{' '}
                <time dateTime={v.llegada.en}>{formatoFechaHora(v.llegada.en)}</time>
              </li>
              <li>
                Recibida por nosotros:{' '}
                <time dateTime={v.llegada.recibidaEn}>{formatoFechaHora(v.llegada.recibidaEn)}</time>
              </li>
              {v.llegada.ubicacion && (
                <>
                  <li>
                    Distancia a la casa:{' '}
                    {v.llegada.ubicacion.distanciaM != null
                      ? `${Math.round(v.llegada.ubicacion.distanciaM)} m`
                      : 'Sin medir'}
                  </li>
                  <li>Precisión GPS: ±{Math.round(v.llegada.ubicacion.precisionM)} m</li>
                </>
              )}
              <li>Cómo se confirmó: {ETIQUETA_METODO_LLEGADA[metodoDeLlegada(v.llegada)]}</li>
              {v.llegada.manual && (
                <li>
                  Motivo: “{v.llegada.manual.motivo}” · {v.llegada.manual.por.nombre}
                </li>
              )}
              {(v.intentosFallidos ?? 0) > 0 && (
                <li className="text-coral-d">Intentos fallidos antes: {v.intentosFallidos}</li>
              )}
              <li>
                Confianza:{' '}
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[12px] font-semibold ${COLOR_CONFIANZA[v.llegada.confianza]}`}
                >
                  {ETIQUETA_CONFIANZA[v.llegada.confianza]}
                </span>
              </li>
            </ul>
          </Bloque>
        )}
        {v.salida && (
          <Bloque label="Salida">
            <ul className="space-y-1 text-ink">
              <li>
                Hora en el teléfono:{' '}
                <time dateTime={v.salida.en}>{formatoFechaHora(v.salida.en)}</time>
              </li>
              <li>
                Recibida por nosotros:{' '}
                <time dateTime={v.salida.recibidaEn}>{formatoFechaHora(v.salida.recibidaEn)}</time>
              </li>
              {duracion && <li>Duración en sitio: {duracion}</li>}
              {s.metodoPago === 'efectivo' && v.salida.cobroEfectivoCentavos != null && (
                <li>Cobró en efectivo: {formatoQ(v.salida.cobroEfectivoCentavos)}</li>
              )}
            </ul>
          </Bloque>
        )}
        {v.confirmacion && (
          <Bloque label="Confirmación">
            <p>
              {v.confirmacion.por === 'automatica'
                ? 'Confirmado automáticamente'
                : 'Confirmado por el cliente'}{' '}
              · <time dateTime={v.confirmacion.en}>{formatoFechaHora(v.confirmacion.en)}</time>
            </p>
            {v.confirmacion.efectivoDeclaradoCentavos != null && (
              <p className="text-mut">
                Cliente declaró {formatoQ(v.confirmacion.efectivoDeclaradoCentavos)} en efectivo
              </p>
            )}
          </Bloque>
        )}
      </dl>

      <div className="mt-4">
        {direccion === null && !errorDir && (
          <BotonPanel variante="secundario" onClick={() => void abrirDireccion()}>
            Ver dirección
          </BotonPanel>
        )}
        {direccion === 'cargando' && (
          <Pendiente>
            <span className="mt-2 block text-mut">Cargando dirección…</span>
          </Pendiente>
        )}
        {direccion && direccion !== 'cargando' && (
          <div className="mt-2 rounded-control border border-line bg-soft px-3 py-2 text-[13px]">
            <p className="font-semibold">{direccion.direccion}</p>
            {direccion.referencias && <p className="mt-1 text-mut">{direccion.referencias}</p>}
          </div>
        )}
        {errorDir && <p className="mt-2 text-coral-d">{errorDir}</p>}
      </div>

      {fotos.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 font-semibold text-ink">Fotos</h3>
          <ul className="grid grid-cols-4 gap-2">
            {fotos.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  className="aspect-square w-full overflow-hidden rounded-control border border-line"
                  onClick={() => setFotoGrande(f.miniatura)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.miniatura} alt="" className="h-full w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialogo abierto={!!fotoGrande} alCerrar={() => setFotoGrande(null)} titulo="Foto del servicio">
        {fotoGrande && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fotoGrande} alt="" className="max-h-[70vh] w-full rounded-control object-contain" />
        )}
      </Dialogo>
    </Seccion>
  )
}

function Bloque({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[12.5px] font-semibold text-mut">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  )
}