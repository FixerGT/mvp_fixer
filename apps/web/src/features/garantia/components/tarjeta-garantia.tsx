'use client'

import { FIXO_CONFIG, formatoFechaHora, puede, type Solicitud } from '@fixer/domain'
import { useRef, useState } from 'react'
import { useSubirArchivo } from '@/features/archivos/hooks/use-subir-archivo'
import { Tarjeta } from '@/features/seguimiento/components/tarjeta'
import { useAccionCliente } from '@/features/seguimiento/hooks/use-seguimiento'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'

type Tipo = 'repaso' | 'dano' | 'perdida'

const TITULO: Record<Tipo, string> = { repaso: 'Pedir un repaso', dano: 'Reportar un daño', perdida: 'Reportar un objeto perdido' }
const AYUDA: Record<Tipo, string> = {
  repaso: 'Sube de 1 a 6 fotos de lo que quedó pendiente. Respondemos en 4 horas hábiles y, si procede, volvemos sin costo.',
  dano: 'Sube de 1 a 6 fotos del daño. Fixer cubre hasta Q1,000 por servicio.',
  perdida: 'Cuéntanos qué falta y dónde estaba. Lo revisamos de inmediato.',
}

/**
 * Garantía de la limpieza: repaso o daño dentro de las 48 horas de terminado el servicio, y
 * pérdida de objetos sin plazo. Muestra el reclamo abierto y su respuesta.
 */
export function TarjetaGarantia({ solicitud: s }: { solicitud: Solicitud }) {
  const [abierto, setAbierto] = useState<Tipo | null>(null)
  const puedeRepaso = puede(s, 'solicitar_repaso', 'cliente', FIXO_CONFIG, { ahora: new Date().toISOString() }).ok
  const puedeDano = puede(s, 'reportar_dano', 'cliente', FIXO_CONFIG, { ahora: new Date().toISOString() }).ok
  const puedePerdida = puede(s, 'reportar_perdida', 'cliente', FIXO_CONFIG).ok
  const d = s.disputa
  if (!d && !puedeRepaso && !puedeDano && !puedePerdida) return null

  return (
    <Tarjeta id="garantia" titulo="¿Algo no quedó bien?">
      {d && d.tipo && (
        <div className="mt-2 rounded-control bg-soft px-4 py-3 text-[15px]">
          <p className="font-semibold">
            {d.tipo === 'repaso' ? 'Pediste un repaso' : d.tipo === 'dano' ? 'Reportaste un daño' : 'Reportaste un objeto perdido'}
            {' · '}
            {formatoFechaHora(d.en)}
          </p>
          {d.resolucion ? (
            <p className="mt-1">
              {d.resolucion.forma === 'repaso' && d.resolucion.repaso
                ? `Programamos el repaso para el ${d.resolucion.repaso.fecha}.`
                : d.resolucion.nota}
            </p>
          ) : (
            <p className="mt-1 text-mut">
              {d.venceRespuesta ? `Te respondemos antes del ${formatoFechaHora(d.venceRespuesta)}.` : 'Nuestro equipo lo está revisando.'} También puedes
              escribir a atencion@fixer.gt.
            </p>
          )}
        </div>
      )}
      {!d && (
        <>
          <p className="mt-2 text-[15px] text-mut">Tienes 48 horas después del servicio para pedir un repaso o reportar un daño.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {puedeRepaso && (
              <Boton variante="secundario" onClick={() => setAbierto('repaso')}>
                Pedir repaso
              </Boton>
            )}
            {puedeDano && (
              <Boton variante="secundario" onClick={() => setAbierto('dano')}>
                Reportar un daño
              </Boton>
            )}
            {puedePerdida && (
              <Boton variante="secundario" onClick={() => setAbierto('perdida')}>
                Objeto perdido
              </Boton>
            )}
          </div>
        </>
      )}
      {abierto && <FormularioReclamo solicitud={s} tipo={abierto} onCerrar={() => setAbierto(null)} />}
    </Tarjeta>
  )
}

function FormularioReclamo({ solicitud: s, tipo, onCerrar }: { solicitud: Solicitud; tipo: Tipo; onCerrar: () => void }) {
  const { ejecutar, enviando, error } = useAccionCliente(s)
  const { subir, subiendo } = useSubirArchivo()
  const [detalle, setDetalle] = useState('')
  const [monto, setMonto] = useState('')
  const [archivos, setArchivos] = useState<File[]>([])
  const [errorLocal, setErrorLocal] = useState<string | null>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const necesitaFotos = tipo !== 'perdida'

  async function enviar() {
    setErrorLocal(null)
    if (detalle.trim().length < 10) return setErrorLocal('Cuéntanos qué pasó (al menos 10 letras).')
    if (necesitaFotos && archivos.length === 0) return setErrorLocal('Agrega al menos una foto.')
    const ids: string[] = []
    for (const f of archivos) {
      const r = await subir({ proposito: 'foto_servicio', solicitudId: s.id, nombre: f.name, archivo: f })
      if (!r.ok) return setErrorLocal(r.mensaje)
      ids.push(r.archivo.archivoId)
    }
    const centavos = monto.trim() ? Math.round(Number(monto.replace(',', '.')) * 100) : null
    if (tipo === 'dano' && centavos != null && !(centavos > 0)) return setErrorLocal('Escribe el monto solo con números.')
    const ok =
      tipo === 'repaso'
        ? await ejecutar({ tipo: 'solicitar_repaso', detalle, fotos: ids })
        : tipo === 'dano'
          ? await ejecutar({ tipo: 'reportar_dano', detalle, fotos: ids, ...(centavos ? { montoEstimadoCentavos: centavos } : {}) })
          : await ejecutar({ tipo: 'reportar_perdida', detalle })
    if (ok) onCerrar()
  }

  return (
    <form
      className="mt-4 grid gap-3 border-t border-line pt-4"
      onSubmit={(e) => {
        e.preventDefault()
        void enviar()
      }}
    >
      <h3 className="font-ui text-base font-bold">{TITULO[tipo]}</h3>
      <p className="text-[15px] text-mut">{AYUDA[tipo]}</p>
      <label className="text-[15px] font-semibold" htmlFor={`detalle-${tipo}`}>
        Qué pasó
      </label>
      <textarea
        id={`detalle-${tipo}`}
        rows={3}
        maxLength={1000}
        value={detalle}
        onChange={(e) => setDetalle(e.target.value)}
        className="block w-full resize-y rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil"
      />
      {tipo === 'dano' && (
        <>
          <label className="text-[15px] font-semibold" htmlFor="monto-dano">
            Valor aproximado en quetzales (opcional)
          </label>
          <input
            id="monto-dano"
            inputMode="decimal"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            className="block w-full rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil"
          />
        </>
      )}
      {necesitaFotos && (
        <div>
          <label className="text-[15px] font-semibold" htmlFor={`fotos-${tipo}`}>
            Fotos (1 a 6)
          </label>
          <input
            ref={entrada}
            id={`fotos-${tipo}`}
            type="file"
            accept="image/jpeg,image/webp"
            multiple
            onChange={(e) => setArchivos(Array.from(e.target.files ?? []).slice(0, 6))}
            className="mt-1 block w-full text-[15px]"
          />
          {archivos.length > 0 && <p className="mt-1 text-sm text-mut">{archivos.length} foto(s) lista(s).</p>}
        </div>
      )}
      <Alerta mensaje={errorLocal ?? error} />
      <div className="flex gap-2">
        <Boton type="submit" disabled={enviando || subiendo}>
          {enviando || subiendo ? 'Enviando…' : 'Enviar'}
        </Boton>
        <Boton variante="fantasma" onClick={onCerrar}>
          Cancelar
        </Boton>
      </div>
    </form>
  )
}
