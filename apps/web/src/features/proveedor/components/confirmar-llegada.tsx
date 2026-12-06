'use client'

import type { ErrorRepo } from '@fixer/data'
import type { AccionInput, Solicitud } from '@fixer/domain'
import { useCallback, useId, useRef, useState } from 'react'
import { procesarFotoServicio } from '@/shared/lib/fotos'
import { crearObtenerUbicacion } from '@/shared/lib/ubicacion'
import { Boton } from '@/shared/ui/boton'
import { usePuedeLeerQr } from '../hooks/use-camara-qr'
import {
  codigoCompleto,
  limpiarCodigo,
  mensajeLlegada,
  modoInicial,
  type ModoLlegada,
} from '../model/llegada'
import { EscanerQr } from './escaner-qr'

export type ResultadoEnvio = { ok: true } | { ok: false; error: ErrorRepo } | { ok: 'en_cola' }

const OPCIONES: Array<{ modo: ModoLlegada; texto: string }> = [
  { modo: 'qr', texto: 'Escanear el QR del cliente' },
  { modo: 'codigo', texto: 'Escribir el código de 4 números' },
  { modo: 'nadie', texto: 'No hay nadie en casa' },
]

/**
 * "Llegué": foto de la fachada y, si hay alguien, el QR que muestra el cliente o el código
 * que le dicta. Sin lector de QR o sin permiso de cámara, pasa al código.
 * Si no hay nadie, se marca igual con ubicación y foto, y avisamos al cliente.
 */
export function ConfirmarLlegada({
  solicitud: s,
  enviar,
}: {
  solicitud: Solicitud
  enviar: (accion: AccionInput, clave: string, fotoCompleta?: string) => Promise<ResultadoEnvio>
}) {
  const puedeLeerQr = usePuedeLeerQr()
  const bloqueada = s.verificacion.bloqueada === true
  const [camaraNoSirve, setCamaraNoSirve] = useState(false)
  const qrDisponible = puedeLeerQr && !camaraNoSirve && !bloqueada
  const [elegido, setElegido] = useState<ModoLlegada | null>(null)
  const modo: ModoLlegada =
    elegido && !(elegido === 'qr' && !qrDisponible) && !(bloqueada && elegido !== 'nadie')
      ? elegido
      : modoInicial({ bloqueada, puedeLeerQr: qrDisponible })

  const [escaneando, setEscaneando] = useState(false)
  const [revisando, setRevisando] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const foto = useRef<HTMLInputElement>(null)
  const campoCodigo = useRef<HTMLInputElement>(null)
  const ocupado = useRef(false)
  const id = useId()

  const registrar = useCallback(
    async (presencial?: { metodo: 'qr' | 'codigo'; valor: string }) => {
      if (ocupado.current) return
      const archivo = foto.current?.files?.[0]
      if (!archivo) {
        setEscaneando(false)
        setError('Primero toma la foto de la fachada.')
        foto.current?.focus()
        return
      }
      ocupado.current = true
      setRevisando(true)
      setError(null)
      try {
        const ahora = new Date().toISOString()
        const procesada = await procesarFotoServicio(archivo, ahora)
        const ubicacion = await crearObtenerUbicacion()()
        const r = await enviar(
          {
            tipo: 'registrar_llegada',
            en: ahora,
            foto: {
              id: crypto.randomUUID(),
              momento: 'fachada',
              tomadaEn: procesada.tomadaEn,
              tipoMime: procesada.tipoMime,
              miniatura: procesada.miniatura,
            },
            ubicacion: ubicacion ?? undefined,
            ...(presencial ? { presencial } : {}),
          },
          `llegada:${s.id}:${ahora}`,
          procesada.dataUrl,
        )
        if (r.ok === false) {
          // Tras un rechazo la cámara se apaga: se vuelve a abrir solo si la persona lo pide.
          setEscaneando(false)
          setError(mensajeLlegada(r.error))
          if (r.error.codigo === 'LLEGADA_BLOQUEADA') setElegido('nadie')
          if (presencial?.metodo === 'codigo') {
            setCodigo('')
            campoCodigo.current?.focus()
          }
        }
      } catch (e) {
        setEscaneando(false)
        setError(e instanceof Error ? e.message : 'No pudimos procesar la foto.')
      } finally {
        ocupado.current = false
        setRevisando(false)
      }
    },
    [enviar, s.id],
  )

  const sinCamara = useCallback((motivo: 'no_disponible' | 'sin_permiso') => {
    setCamaraNoSirve(true)
    setEscaneando(false)
    setAviso(
      motivo === 'sin_permiso'
        ? 'No pudimos abrir la cámara. Pide al cliente el código de 4 números.'
        : 'Este teléfono no puede leer el QR. Pide al cliente el código de 4 números.',
    )
  }, [])

  function principal() {
    if (modo === 'qr') {
      if (!foto.current?.files?.[0]) {
        setError('Primero toma la foto de la fachada.')
        foto.current?.focus()
        return
      }
      setError(null)
      setEscaneando(true)
      return
    }
    if (modo === 'codigo') {
      if (!codigoCompleto(codigo)) {
        setError('Escribe los 4 números del código.')
        campoCodigo.current?.focus()
        return
      }
      void registrar({ metodo: 'codigo', valor: codigo })
      return
    }
    void registrar()
  }

  const textoPrincipal =
    modo === 'qr' ? (error ? 'Escanear otra vez' : 'Escanear el QR') : 'Confirmar llegada'
  const opciones = OPCIONES.filter((o) =>
    bloqueada ? o.modo === 'nadie' : o.modo !== 'qr' || qrDisponible,
  )
  const idError = `${id}-error`

  return (
    <section aria-labelledby={`${id}-titulo`} className="space-y-4 rounded-card border border-line bg-white p-4">
      <h2 id={`${id}-titulo`} className="font-semibold text-ink">
        Llegué
      </h2>

      <label className="block space-y-1">
        <span className="text-[14px] text-mut">Foto de la fachada</span>
        <input
          ref={foto}
          id="foto-fachada"
          type="file"
          accept="image/*"
          capture="environment"
          className="min-h-11 w-full text-[15px] file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-2 file:border-anil file:bg-transparent file:px-4 file:font-semibold file:text-anil"
          onChange={() => setError(null)}
        />
      </label>

      {bloqueada && (
        <p role="status" className="rounded-control bg-coral-l px-3 py-2 text-[15px] font-medium text-coral-d">
          Se bloqueó la confirmación con código por intentos fallidos. Marca tu llegada sin código:
          avisamos al cliente y a nuestro equipo.
        </p>
      )}

      {opciones.length > 1 && (
        <fieldset>
          <legend className="text-[14px] text-mut">¿Quién te recibe?</legend>
          <div className="mt-2 grid gap-2">
            {opciones.map((o) => (
              <label
                key={o.modo}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-control border px-3 has-focus-visible:outline-3 has-focus-visible:outline-coral ${
                  modo === o.modo ? 'border-anil bg-anil-l' : 'border-line'
                }`}
              >
                <input
                  type="radio"
                  name={`${id}-modo`}
                  value={o.modo}
                  checked={modo === o.modo}
                  onChange={() => {
                    setElegido(o.modo)
                    setEscaneando(false)
                    setError(null)
                  }}
                  className="h-5 w-5 accent-anil"
                />
                <span className="text-[15px] text-ink">{o.texto}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {aviso && (
        <p role="status" className="rounded-control bg-sol-l px-3 py-2 text-[15px] text-sol-d">
          {aviso}
        </p>
      )}

      {modo === 'qr' && escaneando && (
        <EscanerQr
          codigoServicio={s.codigo}
          pausado={revisando}
          alLeer={(contenido) => void registrar({ metodo: 'qr', valor: contenido })}
          alNoPoder={sinCamara}
        />
      )}

      {modo === 'codigo' && (
        <label className="block space-y-1">
          <span className="text-[14px] text-mut">Código de 4 números</span>
          <input
            ref={campoCodigo}
            value={codigo}
            onChange={(e) => {
              setCodigo(limpiarCodigo(e.target.value))
              setError(null)
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? idError : undefined}
            className="min-h-12 w-full rounded-control border border-line px-3 text-center text-[24px] tracking-[0.4em] tabular-nums"
          />
        </label>
      )}

      {modo === 'nadie' && (
        <p className="text-[15px] text-mut">
          Guardamos tu ubicación y la foto, y le avisamos al cliente.
        </p>
      )}

      {error && (
        <p id={idError} role="alert" className="rounded-control bg-coral-l px-3 py-2 text-[15px] font-medium text-coral-d">
          {error}
        </p>
      )}

      {modo === 'qr' && escaneando ? (
        <Boton type="button" variante="fantasma" onClick={() => setEscaneando(false)} className="w-full">
          Cerrar la cámara
        </Boton>
      ) : (
        <Boton type="button" disabled={revisando} onClick={principal} className="w-full">
          {revisando ? 'Revisando…' : textoPrincipal}
        </Boton>
      )}
    </section>
  )
}
