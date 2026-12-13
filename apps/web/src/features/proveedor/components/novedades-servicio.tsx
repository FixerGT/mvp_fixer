'use client'

import { FIXO_CONFIG, puede, type AccionInput, type Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'

type Formulario = 'retraso' | 'riesgo' | 'retiro' | null

const claseEntrada =
  'mt-1.5 block w-full rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil'

/** Lo que la persona avisa durante el servicio: retraso, nadie abre, riesgo o retirarse por seguridad. */
export function NovedadesServicio({
  solicitud: s,
  actor,
}: {
  solicitud: Solicitud
  actor: { tipo: 'proveedor'; id: string; nombre: string }
}) {
  const [abierto, setAbierto] = useState<Formulario>(null)
  const [minutos, setMinutos] = useState('15')
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const ahora = new Date().toISOString()
  const permitido = (tipo: AccionInput['tipo']) => puede(s, tipo, 'proveedor', FIXO_CONFIG, { ahora }).ok
  const retraso = permitido('avisar_retraso')
  const sinAcceso = permitido('reportar_sin_acceso')
  const riesgo = permitido('reportar_riesgo')
  const retiro = permitido('retirarse_por_seguridad')
  if (!retraso && !sinAcceso && !riesgo && !retiro) return null

  async function enviar(accion: AccionInput, mensaje: string) {
    setOcupado(true)
    setError(null)
    setOk(null)
    const r = await repositorio().ejecutar(s.id, accion, actor)
    setOcupado(false)
    if (!r.ok) return setError(r.error.mensaje)
    setOk(mensaje)
    setAbierto(null)
    setTexto('')
  }

  async function nadieAbre() {
    setOcupado(true)
    setError(null)
    const a = await repositorio().ejecutar(s.id, { tipo: 'registrar_intento_contacto', medio: 'llamada', nota: 'Nadie abre' }, actor)
    setOcupado(false)
    if (!a.ok && a.error.codigo !== 'DATOS_INVALIDOS') return setError(a.error.mensaje)
    await enviar({ tipo: 'reportar_sin_acceso', nota: 'Nadie abre' }, 'Avisamos a nuestro equipo.')
  }

  return (
    <section aria-labelledby="novedades-titulo" className="rounded-card border border-line bg-white p-5">
      <h2 id="novedades-titulo" className="font-ui text-lg font-bold tracking-tight">
        ¿Algo pasó?
      </h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {retraso && (
          <Boton variante="secundario" onClick={() => setAbierto('retraso')}>
            Voy a llegar tarde
          </Boton>
        )}
        {sinAcceso && (
          <Boton variante="secundario" disabled={ocupado} onClick={() => void nadieAbre()}>
            Nadie abre
          </Boton>
        )}
        {riesgo && (
          <Boton variante="secundario" onClick={() => setAbierto('riesgo')}>
            Reportar un riesgo
          </Boton>
        )}
        {retiro && (
          <Boton variante="peligro" onClick={() => setAbierto('retiro')}>
            Retirarme por seguridad
          </Boton>
        )}
      </div>
      {abierto && (
        <form
          className="mt-4 grid gap-3"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (abierto === 'retraso') {
              void enviar({ tipo: 'avisar_retraso', minutos: Number(minutos), motivo: texto }, 'Avisamos al cliente.')
            } else if (abierto === 'riesgo') {
              void enviar({ tipo: 'reportar_riesgo', detalle: texto }, 'Avisamos a nuestro equipo.')
            } else {
              void enviar({ tipo: 'retirarse_por_seguridad', detalle: texto }, 'Nuestro equipo revisará lo que pasó.')
            }
          }}
        >
          {abierto === 'retraso' && (
            <div>
              <label htmlFor="nov-min" className="text-[15px] font-semibold">
                ¿Cuántos minutos?
              </label>
              <input id="nov-min" inputMode="numeric" value={minutos} onChange={(e) => setMinutos(e.target.value)} className={claseEntrada} />
            </div>
          )}
          <div>
            <label htmlFor="nov-texto" className="text-[15px] font-semibold">
              {abierto === 'retraso' ? 'Motivo' : 'Cuéntanos qué pasó'}
            </label>
            <textarea id="nov-texto" rows={3} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} className={claseEntrada} />
          </div>
          <div className="flex gap-2">
            <Boton type="submit" disabled={ocupado || texto.trim().length < 3}>
              {ocupado ? 'Enviando…' : 'Enviar'}
            </Boton>
            <Boton variante="fantasma" onClick={() => setAbierto(null)}>
              Cancelar
            </Boton>
          </div>
        </form>
      )}
      <Alerta mensaje={error} className="mt-3" />
      {ok && (
        <p role="status" className="mt-3 text-[15px] font-semibold text-ok">
          {ok}
        </p>
      )}
    </section>
  )
}
