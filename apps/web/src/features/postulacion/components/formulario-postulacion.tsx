'use client'

import { useId, useMemo, useState, type FormEvent } from 'react'
import { EnlaceLegal } from '@/features/legal/components/cuadro-legal'
import { repositorio, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { Campo, MensajeError, claseEntrada } from '@/features/solicitud/components/controles'
import { TRABAJA } from '../content/textos'
import { ExitoPostulacion } from './exito-postulacion'
import { SelectorArchivoCv } from './selector-archivo-cv'
import {
  MUNICIPIOS,
  OPCIONES_DISPONIBILIDAD,
  OPCIONES_EXPERIENCIA,
  aEntrada,
  borradorVacio,
  formatearTelefonoEntrada,
  idCampo,
  validarPostulacion,
  type BorradorPostulacion,
  type ErroresPostulacion,
} from '../model/formulario'

const CAMPOS_DEL_FORMULARIO = new Set([
  'nombre',
  'telefono',
  'correo',
  'municipioId',
  'experiencia',
  'disponibilidad',
  'sobreTi',
  'cv',
  'aceptaPrivacidad',
])

export function FormularioPostulacion() {
  const enCliente = useEnCliente()
  if (!enCliente) {
    return (
      <div className="rounded-card border border-line bg-white p-6" aria-busy="true">
        <div className="h-8 w-2/3 rounded bg-soft" />
        <div className="mt-6 h-64 rounded bg-soft" />
      </div>
    )
  }
  return <Formulario />
}

function Formulario() {
  const idempotencyKey = useMemo(() => crypto.randomUUID(), [])
  const [borrador, setBorrador] = useState<BorradorPostulacion>(borradorVacio)
  const [errores, setErrores] = useState<ErroresPostulacion>({})
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const idBase = useId()

  if (exito) {
    return (
      <div className="rounded-card border border-line bg-white p-5 md:p-8">
        <ExitoPostulacion referencia={exito} />
      </div>
    )
  }

  const maxSobreTi = 500

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const v = validarPostulacion(borrador, idempotencyKey)
    setErrores(v)
    if (Object.keys(v).length > 0) return
    setEnviando(true)
    setErrorEnvio(null)
    const r = await repositorio().crearPostulacion(aEntrada(borrador, idempotencyKey))
    setEnviando(false)
    if (!r.ok) {
      if (r.error.codigo === 'DATOS_INVALIDOS' && 'campos' in r.error) {
        const enFormulario: ErroresPostulacion = {}
        const otros: string[] = []
        for (const [clave, mensaje] of Object.entries(r.error.campos)) {
          if (CAMPOS_DEL_FORMULARIO.has(clave)) enFormulario[clave] = mensaje
          else otros.push(mensaje)
        }
        setErrores(enFormulario)
        if (otros.length > 0) setErrorEnvio(otros[0] ?? r.error.mensaje)
        else if (Object.keys(enFormulario).length === 0) setErrorEnvio(r.error.mensaje)
      } else setErrorEnvio(r.error.mensaje)
      return
    }
    setExito(r.valor.referencia)
  }

  function toggleDisponibilidad(opcion: string) {
    setBorrador((b) => {
      const tiene = b.disponibilidad.includes(opcion)
      return {
        ...b,
        disponibilidad: tiene ? b.disponibilidad.filter((x) => x !== opcion) : [...b.disponibilidad, opcion],
      }
    })
  }

  return (
    <form onSubmit={enviar} noValidate className="rounded-card border border-line bg-white p-5 md:p-8">
      <h1 className="font-ui text-2xl font-bold text-ink">{TRABAJA.titulo}</h1>

      <Alerta mensaje={errorEnvio} className="mt-4" />

      {/* Honeypot */}
      <div className="sr-only" aria-hidden>
        <label htmlFor={`${idBase}-trampa`}>Deja este campo vacío</label>
        <input
          id={`${idBase}-trampa`}
          name="empresa"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={borrador.trampa}
          onChange={(e) => setBorrador((b) => ({ ...b, trampa: e.target.value }))}
        />
      </div>

      <div className="mt-6 grid gap-5">
        <Campo id={idCampo('nombre')} etiqueta="Nombre completo" error={errores.nombre}>
          {(p) => (
            <input
              {...p}
              value={borrador.nombre}
              onChange={(e) => setBorrador((b) => ({ ...b, nombre: e.target.value }))}
              autoComplete="name"
              className={claseEntrada}
            />
          )}
        </Campo>

        <Campo
          id={idCampo('telefono')}
          etiqueta="Teléfono o WhatsApp"
          ayuda="8 dígitos, sin +502."
          error={errores.telefono}
        >
          {(p) => (
            <input
              {...p}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={borrador.telefono}
              onChange={(e) => setBorrador((b) => ({ ...b, telefono: formatearTelefonoEntrada(e.target.value) }))}
              placeholder="5555 0000"
              className={claseEntrada}
            />
          )}
        </Campo>

        <Campo id={idCampo('correo')} etiqueta="Correo" opcional error={errores.correo}>
          {(p) => (
            <input
              {...p}
              type="email"
              autoComplete="email"
              value={borrador.correo}
              onChange={(e) => setBorrador((b) => ({ ...b, correo: e.target.value }))}
              className={claseEntrada}
            />
          )}
        </Campo>

        <Campo id={idCampo('municipioId')} etiqueta="Municipio donde resides" error={errores.municipioId}>
          {(p) => (
            <select
              {...p}
              value={borrador.municipioId}
              onChange={(e) => setBorrador((b) => ({ ...b, municipioId: e.target.value as BorradorPostulacion['municipioId'] }))}
              className={claseEntrada}
            >
              <option value="">Elige tu municipio</option>
              {MUNICIPIOS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
          )}
        </Campo>

        <Campo id={idCampo('experiencia')} etiqueta="Experiencia" error={errores.experiencia}>
          {(p) => (
            <select
              {...p}
              value={borrador.experiencia}
              onChange={(e) => setBorrador((b) => ({ ...b, experiencia: e.target.value }))}
              className={claseEntrada}
            >
              <option value="">Elige una opción</option>
              {OPCIONES_EXPERIENCIA.map((op) => (
                <option key={op} value={op}>
                  {op}
                </option>
              ))}
            </select>
          )}
        </Campo>

        <fieldset>
          <legend className="mb-2 block text-[15px] font-semibold text-ink">Disponibilidad</legend>
          <div className="flex flex-col gap-2">
            {OPCIONES_DISPONIBILIDAD.map((op) => {
              const marca = `${idCampo('disp')}-${op}`
              const activo = borrador.disponibilidad.includes(op)
              return (
                <label key={op} htmlFor={marca} className="flex cursor-pointer items-center gap-3 rounded-control border border-line px-4 py-3 hover:border-anil">
                  <input
                    id={marca}
                    type="checkbox"
                    checked={activo}
                    onChange={() => toggleDisponibilidad(op)}
                    className="h-5 w-5 rounded border-line text-anil"
                  />
                  <span>{op}</span>
                </label>
              )
            })}
          </div>
          <MensajeError id={idCampo('disponibilidad')} error={errores.disponibilidad} />
        </fieldset>

        <Campo id={idCampo('sobreTi')} etiqueta="Cuéntanos sobre ti" error={errores.sobreTi}>
          {(p) => (
            <>
              <textarea
                {...p}
                rows={5}
                maxLength={maxSobreTi + 10}
                value={borrador.sobreTi}
                onChange={(e) => setBorrador((b) => ({ ...b, sobreTi: e.target.value.slice(0, maxSobreTi) }))}
                className={`${claseEntrada} min-h-[120px] resize-y`}
              />
              <p className="mt-1 text-right text-sm text-mut" aria-live="polite">
                {borrador.sobreTi.length}/{maxSobreTi}
              </p>
            </>
          )}
        </Campo>

        <Campo id={idCampo('cv')} etiqueta="CV (opcional)" ayuda="JPG, PNG, WEBP, PDF, DOC o DOCX. Máximo 5 MB.">
          {() => (
            <SelectorArchivoCv
              id={idCampo('cv')}
              valor={borrador.cv}
              error={errores.cv}
              alCambiar={(cv) => setBorrador((b) => ({ ...b, cv }))}
              alError={(mensaje) =>
                setErrores((er) => {
                  const next = { ...er }
                  if (mensaje) next.cv = mensaje
                  else delete next.cv
                  return next
                })
              }
            />
          )}
        </Campo>

        <div className="rounded-control border border-line bg-soft/50 p-4">
          <label htmlFor={idCampo('aceptaPrivacidad')} className="flex cursor-pointer gap-3">
            <input
              id={idCampo('aceptaPrivacidad')}
              type="checkbox"
              checked={borrador.aceptaPrivacidad}
              onChange={(e) => setBorrador((b) => ({ ...b, aceptaPrivacidad: e.target.checked }))}
              className="mt-1 h-5 w-5 shrink-0 rounded border-line text-anil"
              aria-invalid={Boolean(errores.aceptaPrivacidad)}
              aria-describedby={errores.aceptaPrivacidad ? `${idCampo('aceptaPrivacidad')}-error` : undefined}
            />
            <span className="text-[15px] leading-snug text-ink">
              Autorizo el uso de mis datos. Revisamos tu perfil y te contactamos si hay una oportunidad en tu zona; no
              garantiza contratación.
            </span>
          </label>
          <div className="mt-2 pl-8 text-[15px] leading-snug text-ink">
            Lee la <EnlaceLegal cual="privacidad">política de privacidad</EnlaceLegal> y los{' '}
            <EnlaceLegal cual="terminos">términos de uso</EnlaceLegal>.
          </div>
          <MensajeError id={idCampo('aceptaPrivacidad')} error={errores.aceptaPrivacidad} />
        </div>
      </div>

      <Boton type="submit" className="mt-8 w-full" disabled={enviando}>
        {enviando ? TRABAJA.enviando : TRABAJA.enviar}
      </Boton>
    </form>
  )
}
