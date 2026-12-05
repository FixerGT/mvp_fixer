'use client'

import {
  FIXO_CONFIG,
  archivoComprobanteSchema,
  comprobanteActual,
  cotizacionVigente,
  formatoFechaHora,
  formatoQ,
  puede,
  type Comprobante,
  type Solicitud,
} from '@fixer/domain'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useSubirArchivo } from '@/features/archivos/hooks/use-subir-archivo'
import { MODO_DATOS } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { BotonCopiar } from '@/shared/ui/boton-copiar'
import { PAGO } from '../content/textos'
import { useAccionCliente } from '../hooks/use-seguimiento'
import { formatoTamano } from '../model/seguimiento'

type ArchivoComprobante = ReturnType<typeof archivoComprobanteSchema.parse>

interface Elegido extends ArchivoComprobante {
  /** URL local (blob:) solo para la vista previa. Se libera al cambiar o enviar. */
  url: string
  /** El archivo elegido: se sube al enviar y la acción lleva solo la referencia. */
  archivo: File
}

export function TarjetaPago({
  solicitud: s,
  principal,
}: {
  solicitud: Solicitud
  principal: boolean
}) {
  const actual = comprobanteActual(s)
  const puedeSubir = puede(s, 'subir_comprobante', 'cliente', FIXO_CONFIG).ok
  if (!puedeSubir && !actual) return null

  return (
    <section
      aria-labelledby="pago-titulo"
      className={`rounded-card bg-white p-5 sm:p-6 ${puedeSubir ? 'border-2 border-anil shadow-[0_12px_32px_-18px_rgb(59_51_230/0.55)]' : 'border border-line'}`}
    >
      <h2 id="pago-titulo" className="font-ui text-lg font-bold tracking-tight">
        {puedeSubir ? PAGO.titulo : 'Pago'}
      </h2>
      {actual && <EstadoComprobante comprobante={actual} />}
      {puedeSubir && <SubirComprobante solicitud={s} principal={principal} />}
    </section>
  )
}

function EstadoComprobante({ comprobante: c }: { comprobante: Comprobante }) {
  const estilos = {
    en_revision: { caja: 'bg-sol-l text-sol-d', texto: PAGO.enRevision },
    verificado: { caja: 'bg-ok-l text-ok', texto: PAGO.verificado },
    rechazado: { caja: 'bg-coral-l text-coral-d', texto: PAGO.rechazado },
  }[c.estado]
  return (
    <div className={`mt-3 rounded-control px-4 py-3 ${estilos.caja}`}>
      <p className="text-[15px] font-semibold">{estilos.texto}</p>
      {c.estado === 'rechazado' && c.motivoRechazo && (
        <p className="mt-0.5 text-[15px]">Motivo: {c.motivoRechazo}</p>
      )}
      <p className="mt-1 text-sm text-ink/80">
        {c.nombreArchivo} · enviado el {formatoFechaHora(c.subidoEn)}
      </p>
    </div>
  )
}

function SubirComprobante({
  solicitud: s,
  principal,
}: {
  solicitud: Solicitud
  principal: boolean
}) {
  const t = FIXO_CONFIG.transferencia
  const monto = cotizacionVigente(s)?.montoCentavos
  const { ejecutar, enviando: ejecutando, error } = useAccionCliente(s)
  const { subir, subiendo } = useSubirArchivo()
  const enviando = ejecutando || subiendo
  const [elegido, setElegido] = useState<Elegido | null>(null)
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const urlActual = useRef<string | null>(null)

  // Al salir de la pantalla se libera la vista previa.
  useEffect(
    () => () => {
      if (urlActual.current) URL.revokeObjectURL(urlActual.current)
    },
    [],
  )

  function soltarVistaPrevia() {
    if (urlActual.current) URL.revokeObjectURL(urlActual.current)
    urlActual.current = null
  }

  function alElegir(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    soltarVistaPrevia()
    setElegido(null)
    setErrorArchivo(null)
    if (!archivo) return
    const datos = {
      nombre: archivo.name.slice(-120),
      tipoMime: archivo.type,
      tamanoBytes: archivo.size,
    }
    const r = archivoComprobanteSchema.safeParse(datos)
    if (!r.success) {
      setErrorArchivo(
        archivo.size === 0
          ? 'El archivo está vacío'
          : (r.error.issues[0]?.message ?? 'Archivo inválido'),
      )
      e.target.value = ''
      return
    }
    const url = URL.createObjectURL(archivo)
    urlActual.current = url
    setElegido({ ...r.data, url, archivo })
  }

  async function enviar() {
    if (!elegido) {
      setErrorArchivo('Elige la foto o el PDF de tu comprobante')
      input.current?.focus()
      return
    }
    const subido = await subir({
      proposito: 'comprobante',
      archivo: elegido.archivo,
      nombre: elegido.nombre,
      solicitudId: s.id,
    })
    if (!subido.ok) {
      setErrorArchivo(subido.mensaje)
      return
    }
    const ok = await ejecutar({
      tipo: 'subir_comprobante',
      archivo: {
        nombre: elegido.nombre,
        tipoMime: elegido.tipoMime,
        tamanoBytes: elegido.tamanoBytes,
        archivoId: subido.archivo.archivoId,
      },
    })
    if (ok) {
      soltarVistaPrevia()
      setElegido(null)
    }
  }

  /** `copiar`: etiqueta del botón para lectores de pantalla. */
  const datos: Array<{ etiqueta: string; valor: string; copiar?: string }> = [
    { etiqueta: 'Banco', valor: t.banco },
    { etiqueta: 'Tipo de cuenta', valor: t.tipoCuenta },
    { etiqueta: 'Número de cuenta', valor: t.numero, copiar: 'Copiar número de cuenta' },
    { etiqueta: 'A nombre de', valor: t.titular, copiar: 'Copiar nombre del titular' },
  ]

  return (
    <div className="mt-2">
      <p className="text-[15px] text-mut">{PAGO.texto}</p>

      <div className="mt-4 rounded-control border border-line">
        {t.esEjemplo && (
          <p className="border-b border-line bg-sol-l px-4 py-2 text-sm font-semibold text-sol-d">
            {PAGO.ejemplo}
          </p>
        )}
        <dl className="divide-y divide-line">
          {monto !== undefined && (
            <div className="px-4 py-2.5">
              <dt className="text-sm text-mut">Monto</dt>
              <dd className="flex items-center justify-between gap-3 text-lg font-bold tabular-nums text-ink">
                {formatoQ(monto)}
                <BotonCopiar valor={(monto / 100).toFixed(2)} etiqueta="Copiar monto" />
              </dd>
            </div>
          )}
          {datos.map((d) => (
            <div key={d.etiqueta} className="px-4 py-2.5">
              <dt className="text-sm text-mut">{d.etiqueta}</dt>
              <dd className="flex min-h-11 items-center justify-between gap-3 text-[15px] font-semibold text-ink">
                <span className="min-w-0 break-words">{d.valor}</span>
                {d.copiar && <BotonCopiar valor={d.valor} etiqueta={d.copiar} />}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-5">
        <label htmlFor="archivo-comprobante" className="block text-[15px] font-semibold text-ink">
          Comprobante
        </label>
        <p id="archivo-comprobante-ayuda" className="text-sm text-mut">
          {PAGO.formatos}
        </p>
        <input
          ref={input}
          id="archivo-comprobante"
          type="file"
          accept="image/*,application/pdf"
          onChange={alElegir}
          aria-invalid={Boolean(errorArchivo)}
          aria-describedby={`archivo-comprobante-ayuda${errorArchivo ? ' archivo-comprobante-error' : ''}`}
          className={
            'mt-2 block w-full cursor-pointer rounded-control border border-dashed border-line bg-soft p-2 text-sm text-mut ' +
            'file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-anil-l file:px-4 file:font-semibold file:text-anil ' +
            'aria-[invalid=true]:border-coral-d'
          }
        />
        {errorArchivo && (
          <p id="archivo-comprobante-error" className="mt-2 text-sm font-medium text-coral-d">
            {errorArchivo}
          </p>
        )}
        {MODO_DATOS === 'mock' && <p className="mt-1.5 text-[13px] text-mut">{PAGO.demo}</p>}
      </div>

      {elegido && <VistaPrevia elegido={elegido} />}

      <Boton
        variante={principal ? 'principal' : 'secundario'}
        className="mt-5 w-full"
        disabled={enviando}
        aria-busy={enviando}
        onClick={() => void enviar()}
      >
        {enviando ? 'Enviando…' : PAGO.enviar}
      </Boton>
      <Alerta mensaje={error} className="mt-3" />
    </div>
  )
}

function VistaPrevia({ elegido }: { elegido: Elegido }) {
  const esImagen = elegido.tipoMime.startsWith('image/')
  return (
    <figure className="mt-4 overflow-hidden rounded-control border border-line bg-white">
      {esImagen ? (
        // Vista previa local (blob:), no pasa por el optimizador de imágenes.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={elegido.url}
          alt="Vista previa del comprobante"
          className="max-h-72 w-full bg-soft object-contain"
        />
      ) : (
        <div className="flex items-center gap-3 bg-soft px-4 py-5">
          <span
            aria-hidden
            className="grid h-12 w-10 place-items-center rounded-md bg-coral-d text-xs font-bold text-white"
          >
            PDF
          </span>
          <a
            href={elegido.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-2"
          >
            Abrir vista previa
          </a>
        </div>
      )}
      <figcaption className="flex justify-between gap-3 px-4 py-2 text-sm text-mut">
        <span className="truncate">{elegido.nombre}</span>
        <span className="shrink-0 tabular-nums">{formatoTamano(elegido.tamanoBytes)}</span>
      </figcaption>
    </figure>
  )
}
