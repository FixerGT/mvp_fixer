'use client'

import { nombreMunicipio, type Actor, type Hogar } from '@fixer/domain'
import { useState } from 'react'
import {
  FormularioHogar,
  borradorAHogar,
  erroresHogar,
  erroresHogarDesdeCampos,
  hogarVacio,
  primerCampoConError,
  validarBorradorHogar,
  type BorradorHogar,
  type ErroresHogar,
} from '@/features/hogar/components/formulario-hogar'
import { CasaIsometrica } from '@/features/hogar/components/casa-isometrica'
import { repositorio } from '@/shared/lib/repositorio'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { idCampo, type Borrador, type Errores } from '../model/borrador'
import { MensajeError, TarjetaRadio } from './controles'

export function PasoCasa({
  borrador,
  errores,
  hogares,
  clienteId,
  clienteNombre,
  onElegir,
  onNueva,
  actor,
  descripcionDialogo = 'La guardamos en tu perfil para la próxima vez.',
}: {
  borrador: Borrador
  errores: Errores
  hogares: Hogar[] | undefined
  clienteId: string
  clienteNombre: string
  onElegir: (hogarId: string) => void
  onNueva: (hogar: Hogar) => void
  /** Quién guarda la casa. Por defecto, el propio cliente; en el panel, el equipo. */
  actor?: Actor
  descripcionDialogo?: string
}) {
  const [dialogo, setDialogo] = useState(false)
  const [borradorHogar, setBorradorHogar] = useState<BorradorHogar>(hogarVacio())
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [erroresCasa, setErroresCasa] = useState<ErroresHogar>({})
  const id = idCampo('hogarId')

  async function guardarCasa() {
    const mapa = erroresHogar(borradorHogar)
    if (primerCampoConError(mapa)) {
      setErroresCasa(mapa)
      setError(null)
      return
    }
    const err = validarBorradorHogar(borradorHogar)
    if (err) {
      setError(err)
      return
    }
    setGuardando(true)
    setError(null)
    setErroresCasa({})
    const hogar = borradorAHogar(borradorHogar, clienteId)
    const r = await repositorio().guardarHogar(
      hogar,
      actor ?? { tipo: 'cliente', id: clienteId, nombre: clienteNombre },
    )
    setGuardando(false)
    if (!r.ok) {
      if (r.error.codigo === 'DATOS_INVALIDOS') {
        const delServidor = erroresHogarDesdeCampos(r.error.campos)
        if (primerCampoConError(delServidor)) {
          setErroresCasa(delServidor)
          return
        }
      }
      setError(r.error.mensaje)
      return
    }
    onNueva(r.valor)
    setDialogo(false)
    setBorradorHogar(hogarVacio())
  }

  if (!hogares) {
    return <div className="h-40 animate-pulse rounded-card bg-soft" aria-busy="true" />
  }

  return (
  <>
    <fieldset>
      <legend className="sr-only">Casa del servicio</legend>
      <MensajeError id={id} error={errores.hogarId} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {hogares.map((h, i) => (
          <TarjetaRadio
            key={h.id}
            id={i === 0 ? id : undefined}
            nombre="hogar"
            valor={h.id}
            marcada={borrador.hogarId === h.id}
            onElegir={onElegir}
            error={errores.hogarId}
            errorId={`${id}-error`}
          >
            <div className="flex gap-3">
              <div className="w-[72px] shrink-0">
                <CasaIsometrica
                inmueble={{
                  tipo: h.tipo,
                  habitaciones: h.habitaciones,
                  banos: h.banos,
                  niveles: h.niveles,
                  mascotas: h.mascotas,
                  notas: '',
                }}
                />
              </div>
              <div className="min-w-0">
                <span className="block text-[17px] font-bold text-ink">{h.alias}</span>
                <span className="mt-0.5 block text-[14px] text-mut">
                  {h.habitaciones} {h.habitaciones === 1 ? 'cuarto' : 'cuartos'} · {h.banos}{' '}
                  {h.banos === 1 ? 'baño' : 'baños'}
                  {h.ubicacion.zona ? ` · Zona ${h.ubicacion.zona}` : ''}
                </span>
                <span className="mt-0.5 block text-[13px] text-mut">
                  {nombreMunicipio(h.ubicacion.municipioId)}
                </span>
              </div>
            </div>
          </TarjetaRadio>
        ))}
        <button
          type="button"
          onClick={() => setDialogo(true)}
          className="flex min-h-[7rem] items-center justify-center rounded-card border border-dashed border-line bg-soft/50 text-[15px] font-semibold text-anil"
        >
          {hogares.length > 0 ? 'Otra casa' : 'Agregar casa'}
        </button>
      </div>
    </fieldset>
    <Dialogo
      abierto={dialogo}
      alCerrar={() => setDialogo(false)}
      titulo="Agregar casa"
      descripcion={descripcionDialogo}
    >
      <FormularioHogar
        valor={borradorHogar}
        onChange={(v) => {
          setBorradorHogar(v)
          if (primerCampoConError(erroresCasa) || error) {
            setErroresCasa({})
            setError(null)
          }
        }}
        error={error}
        errores={erroresCasa}
        mostrarVistaPrevia={false}
        permitirUbicacion={!actor || actor.tipo === 'cliente'}
      />
      <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
        <Boton type="button" disabled={guardando} onClick={() => void guardarCasa()}>
          {guardando ? 'Guardando…' : 'Guardar casa'}
        </Boton>
        <Boton type="button" variante="secundario" onClick={() => setDialogo(false)}>
          Cancelar
        </Boton>
      </div>
    </Dialogo>
  </>
  )
}