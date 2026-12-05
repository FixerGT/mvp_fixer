'use client'

import {
  ETIQUETA_ETAPA,
  enlaceWhatsApp,
  formatoFechaHora,
  formatoTelefono,
  nombreMunicipio,
  type EtapaPostulacion,
  type Postulacion,
} from '@fixer/domain'
import Link from 'next/link'
import { useId, useState } from 'react'
import { IconoWhatsApp } from '@/features/panel-shell/components/iconos'
import {
  BotonPanel,
  Dialogo,
  ErrorEnLinea,
  PieAcciones,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useGuardar } from '@/features/admin/hooks/use-guardar'
import { repositorio } from '@/shared/lib/repositorio'
import { formatoTamano } from '@/features/seguimiento/model/seguimiento'
import { TipoRegistro } from '@/features/panel-shell/components/tipo-registro'
import { EtapaChip } from './etapa-chip'
import { ETIQUETA_ACCION, destinosDesde } from '../model/acciones'
import { EnlaceArchivo } from '@/features/archivos/components/enlace-archivo'

export function DetallePostulacion({
  postulacion,
  alCerrar,
  variante = 'cajon',
}: {
  postulacion: Postulacion
  alCerrar?: () => void
  variante?: 'cajon' | 'panel'
}) {
  const { guardar, error, ocupado } = useGuardar()
  const [nota, setNota] = useState('')
  const [rechazo, setRechazo] = useState<EtapaPostulacion | null>(null)
  const [motivo, setMotivo] = useState('')
  const idNota = useId()

  const acciones = destinosDesde(postulacion.etapa)

  async function mover(hacia: EtapaPostulacion, opciones?: { motivoRechazo?: string; nota?: string }) {
    const ok = await guardar(
      (r, a) => r.moverPostulacion(postulacion.id, hacia, a, opciones),
      hacia === 'aprobada' ? 'Postulación aprobada.' : 'Etapa actualizada.',
    )
    if (ok) setRechazo(null)
  }

  async function agregarNota() {
    if (!nota.trim()) return
    const ok = await guardar(
      (r, a) => r.agregarNotaPostulacion(postulacion.id, nota.trim(), a),
      'Nota guardada.',
    )
    if (ok) {
      setNota('')
      await repositorio().obtenerPostulacion(postulacion.id)
    }
  }

  const p = postulacion

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-4 lg:px-5">
        <div className="min-w-0">
          <TipoRegistro tipo="postulacion" codigo={p.referencia ?? `PO-${p.id}`} className="mb-1" />
          <h2 className="font-ui text-lg font-semibold text-ink">{p.nombre}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <EtapaChip etapa={p.etapa} />
            <span className="text-sm text-mut">{nombreMunicipio(p.municipioId)}</span>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <a
            href={enlaceWhatsApp(p.telefono, `Hola ${p.nombre}, te escribimos de Fixer sobre tu postulación ${p.referencia}.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-semibold text-ink hover:border-anil hover:text-anil"
          >
            <IconoWhatsApp className="text-ok" />
            WhatsApp
          </a>
          {alCerrar && variante === 'cajon' && (
            <button
              type="button"
              onClick={alCerrar}
              className="grid h-9 w-9 place-items-center rounded-full text-mut hover:bg-soft"
              aria-label="Cerrar detalle"
            >
              ✕
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 lg:px-5">
        {p.etapa === 'aprobada' && p.proveedorId && (
          <p className="mb-4 rounded-control bg-ok-l px-3 py-2 text-[13px] font-medium text-ok">
            Ya es parte del equipo.{' '}
            <Link href="/panel/proveedores" className="font-semibold underline underline-offset-2">
              Ver en proveedores
            </Link>
          </p>
        )}

        {error && <ErrorEnLinea>{error}</ErrorEnLinea>}

        <Seccion titulo="Datos" className="mt-0">
          <dl className="grid gap-2 text-[13.5px]">
            <div>
              <dt className="text-mut">Teléfono</dt>
              <dd>{formatoTelefono(p.telefono)}</dd>
            </div>
            {p.correo && (
              <div>
                <dt className="text-mut">Correo</dt>
                <dd>{p.correo}</dd>
              </div>
            )}
            <div>
              <dt className="text-mut">Experiencia</dt>
              <dd>{p.experiencia}</dd>
            </div>
            <div>
              <dt className="text-mut">Disponibilidad</dt>
              <dd>{p.disponibilidad.join(' · ')}</dd>
            </div>
            <div>
              <dt className="text-mut">Sobre ti</dt>
              <dd className="whitespace-pre-wrap">{p.sobreTi}</dd>
            </div>
          </dl>
        </Seccion>

        {p.cv && (
          <Seccion titulo="CV" className="mt-4">
            <p className="text-[13.5px]">
              {p.cv.nombreArchivo} · {p.cv.tipoMime} · {formatoTamano(p.cv.tamanoBytes)}
            </p>
            {p.cv.archivoId && (
              <p className="mt-1 text-[13.5px]">
                <EnlaceArchivo archivoId={p.cv.archivoId} etiqueta="Ver CV" />
              </p>
            )}
          </Seccion>
        )}

        <Seccion titulo="Historial" className="mt-4">
          <ol className="flex flex-col gap-2 text-[13px]">
            {p.historial.map((paso) => (
              <li key={`${paso.etapa}-${paso.en}`} className="flex justify-between gap-2 border-b border-line/60 pb-2">
                <span className="font-semibold">{ETIQUETA_ETAPA[paso.etapa]}</span>
                <time className="shrink-0 text-mut">{formatoFechaHora(paso.en)}</time>
              </li>
            ))}
          </ol>
        </Seccion>

        {p.motivoRechazo && (
          <Seccion titulo="Motivo de rechazo" className="mt-4">
            <p className="text-[13.5px] text-coral-d">{p.motivoRechazo}</p>
          </Seccion>
        )}

        <Seccion titulo="Notas internas" className="mt-4">
          {p.notas.length === 0 ? (
            <p className="text-mut">Sin notas todavía.</p>
          ) : (
            <ul className="flex flex-col gap-3 text-[13px]">
              {p.notas.map((n) => (
                <li key={`${n.en}-${n.texto}`}>
                  <p>{n.texto}</p>
                  <p className="mt-0.5 text-mut">
                    {n.por.nombre} · {formatoFechaHora(n.en)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <label htmlFor={idNota} className={`${claseEtiqueta} mt-4`}>
            Agregar nota
          </label>
          <textarea
            id={idNota}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            rows={3}
            className={claseCampo}
          />
          <PieAcciones>
            <BotonPanel variante="principal" disabled={ocupado || !nota.trim()} onClick={agregarNota}>
              Guardar nota
            </BotonPanel>
          </PieAcciones>
        </Seccion>

        {acciones.length > 0 && (
          <Seccion titulo="Acciones" className="mt-4">
            <div className="flex flex-col gap-2">
              {acciones.map((hacia) => (
                <BotonPanel
                  key={hacia}
                  variante={hacia === 'rechazada' ? 'peligro' : hacia === 'aprobada' ? 'principal' : 'secundario'}
                  forma="bloque"
                  disabled={ocupado}
                  onClick={() => {
                    if (hacia === 'rechazada') {
                      setMotivo('')
                      setRechazo(hacia)
                      return
                    }
                    void mover(hacia)
                  }}
                >
                  {ETIQUETA_ACCION[hacia]}
                </BotonPanel>
              ))}
            </div>
          </Seccion>
        )}
      </div>
      <Dialogo
        abierto={rechazo === 'rechazada'}
        alCerrar={() => setRechazo(null)}
        titulo="Rechazar postulación"
        descripcion="El motivo es obligatorio. La persona no lo ve en el formulario; queda en el registro interno."
      >
        <label htmlFor="motivo-rechazo" className={claseEtiqueta}>
          Motivo
        </label>
        <textarea
          id="motivo-rechazo"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          rows={4}
          className={claseCampo}
        />
        <PieAcciones>
          <BotonPanel onClick={() => setRechazo(null)}>Cancelar</BotonPanel>
          <BotonPanel
            variante="peligro"
            disabled={!motivo.trim() || ocupado}
            onClick={() => void mover('rechazada', { motivoRechazo: motivo.trim() })}
          >
            Rechazar
          </BotonPanel>
        </PieAcciones>
      </Dialogo>
    </div>
  )
}