'use client'

import { formatoFechaHora, formatoQ, reembolsable, type Solicitud } from '@fixer/domain'
import { useId, useState, type FormEvent } from 'react'
import {
  BotonPanel,
  ErrorEnLinea,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'

const ETIQUETA: Record<string, string> = {
  pendiente: 'Falta mandar el enlace de pago',
  enlace_enviado: 'Enlace enviado, esperando el pago',
  pagado: 'Pagado',
  reembolsado_parcial: 'Reembolsado en parte',
  reembolsado: 'Reembolsado',
}

/** Pago con tarjeta de una reserva: pegar el enlace, marcar el pago y reembolsar. */
export function PagoEquipo({ s }: { s: Solicitud }) {
  const pago = s.pago
  if (!pago) return null
  return (
    <Seccion id="pago" titulo="Pago con tarjeta">
      <p className="text-[15px]">
        <span className="font-semibold">{formatoQ(pago.montoCentavos)}</span> · {ETIQUETA[pago.estado] ?? pago.estado}
      </p>
      {pago.creditoAplicadoCentavos > 0 && (
        <p className="mt-1 text-mut">Saldo a favor aplicado: {formatoQ(pago.creditoAplicadoCentavos)}.</p>
      )}
      {pago.pagadoEn && <p className="mt-1 text-mut">Pagado el {formatoFechaHora(pago.pagadoEn)}.</p>}
      {pago.enlace && (
        <p className="mt-1 break-all text-mut">
          Enlace: {pago.enlace.url} · ref. {pago.enlace.referencia}
        </p>
      )}
      {(pago.estado === 'pendiente' || pago.estado === 'enlace_enviado') && <FormEnlace s={s} />}
      {pago.estado === 'enlace_enviado' && <FormPagado s={s} />}
      {reembolsable(pago) > 0 && <FormReembolso s={s} max={reembolsable(pago)} />}
      {pago.reembolsos.length > 0 && (
        <ul className="mt-3 grid gap-1 text-[15px]">
          {pago.reembolsos.map((r) => (
            <li key={`${r.en}-${r.referencia}`} className="rounded-control bg-soft px-3 py-2">
              Reembolso de {formatoQ(r.montoCentavos)} · {r.motivo} · ref. {r.referencia}
            </li>
          ))}
        </ul>
      )}
      <FacturaEquipo s={s} />
    </Seccion>
  )
}

function FormEnlace({ s }: { s: Solicitud }) {
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [url, setUrl] = useState('')
  const [ref, setRef] = useState('')
  const id = useId()
  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (await ejecutar({ tipo: 'registrar_enlace_pago', proveedor: 'manual', url: url.trim(), referencia: ref.trim() }, 'Enlace de pago guardado.')) {
      setUrl('')
      setRef('')
    }
  }
  return (
    <form onSubmit={enviar} className="mt-4 grid gap-2" noValidate>
      <label htmlFor={`${id}-u`} className={claseEtiqueta}>
        {s.pago?.enlace ? 'Cambiar el enlace de pago' : 'Pegar el enlace de pago (https)'}
      </label>
      <input id={`${id}-u`} value={url} onChange={(e) => setUrl(e.target.value)} className={claseCampo} inputMode="url" />
      <label htmlFor={`${id}-r`} className={claseEtiqueta}>
        Referencia del enlace
      </label>
      <input id={`${id}-r`} value={ref} onChange={(e) => setRef(e.target.value)} className={claseCampo} />
      <ErrorEnLinea>{error}</ErrorEnLinea>
      <div>
        <BotonPanel type="submit" variante="secundario" disabled={ocupado || !url.trim() || !ref.trim()}>
          Guardar enlace
        </BotonPanel>
      </div>
    </form>
  )
}

function FormPagado({ s }: { s: Solicitud }) {
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [ref, setRef] = useState('')
  const id = useId()
  return (
    <form
      className="mt-4 grid gap-2"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        await ejecutar({ tipo: 'registrar_pago', referencia: ref.trim() }, 'Pago registrado.')
      }}
    >
      <label htmlFor={id} className={claseEtiqueta}>
        Referencia del pago recibido
      </label>
      <input id={id} value={ref} onChange={(e) => setRef(e.target.value)} className={claseCampo} />
      <ErrorEnLinea>{error}</ErrorEnLinea>
      <div>
        <BotonPanel type="submit" disabled={ocupado || !ref.trim()}>
          Marcar como pagado
        </BotonPanel>
      </div>
    </form>
  )
}

function FormReembolso({ s, max }: { s: Solicitud; max: number }) {
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [monto, setMonto] = useState('')
  const [motivo, setMotivo] = useState('')
  const [ref, setRef] = useState('')
  const [destino, setDestino] = useState<'tarjeta' | 'credito'>('tarjeta')
  const id = useId()
  const centavos = Math.round(Number(monto.replace(',', '.')) * 100)
  const valido = centavos > 0 && centavos <= max && motivo.trim().length >= 3 && ref.trim().length > 0
  return (
    <form
      className="mt-4 grid gap-2 border-t border-line pt-3"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        if (await ejecutar({ tipo: 'registrar_reembolso', montoCentavos: centavos, motivo: motivo.trim(), referencia: ref.trim(), destino }, 'Reembolso registrado.')) {
          setMonto('')
          setMotivo('')
          setRef('')
        }
      }}
    >
      <p className="text-[13.5px] font-semibold">Reembolsar (hasta {formatoQ(max)})</p>
      <label htmlFor={`${id}-m`} className={claseEtiqueta}>
        Monto en quetzales
      </label>
      <input id={`${id}-m`} value={monto} onChange={(e) => setMonto(e.target.value)} className={claseCampo} inputMode="decimal" />
      <label htmlFor={`${id}-d`} className={claseEtiqueta}>
        A dónde va
      </label>
      <select id={`${id}-d`} value={destino} onChange={(e) => setDestino(e.target.value as 'tarjeta' | 'credito')} className={claseCampo}>
        <option value="tarjeta">A la tarjeta del cliente</option>
        <option value="credito">Como saldo a favor</option>
      </select>
      <label htmlFor={`${id}-t`} className={claseEtiqueta}>
        Motivo
      </label>
      <input id={`${id}-t`} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={claseCampo} />
      <label htmlFor={`${id}-r`} className={claseEtiqueta}>
        Referencia
      </label>
      <input id={`${id}-r`} value={ref} onChange={(e) => setRef(e.target.value)} className={claseCampo} />
      <ErrorEnLinea>{error}</ErrorEnLinea>
      <div>
        <BotonPanel type="submit" variante="peligro" disabled={ocupado || !valido}>
          Registrar reembolso
        </BotonPanel>
      </div>
    </form>
  )
}

function FacturaEquipo({ s }: { s: Solicitud }) {
  const { actor } = usePanel()
  const factura = useConsulta(`factura:${s.id}`, async (r) => {
    const f = await r.facturaDeSolicitud(s.id, actor)
    return f.ok ? f.valor : null
  })
  const [serie, setSerie] = useState('')
  const [numero, setNumero] = useState('')
  const [uuid, setUuid] = useState('')
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  if (!factura) return null
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="text-[13.5px] font-semibold">Factura</p>
      <p className="mt-1 text-[15px]">
        NIT {factura.nit} · {factura.nombre} · {formatoQ(factura.montoCentavos)} (IVA {formatoQ(factura.ivaCentavos)})
      </p>
      {factura.estado === 'emitida' ? (
        <p className="mt-1 text-mut">
          Emitida: serie {factura.serie}, número {factura.numero}.
        </p>
      ) : factura.estado === 'anulada' ? (
        <p className="mt-1 text-mut">Anulada.</p>
      ) : (
        <form
          className="mt-2 grid gap-2"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            const r = await repositorio().emitirFactura(factura.id, { serie, numero, autorizacionUuid: uuid }, actor)
            if (!r.ok) setError(r.error.mensaje)
          }}
        >
          <p className="text-mut">Emítela en el portal de tu certificador y registra aquí los datos.</p>
          <label htmlFor={`${id}-s`} className={claseEtiqueta}>
            Serie
          </label>
          <input id={`${id}-s`} value={serie} onChange={(e) => setSerie(e.target.value)} className={claseCampo} />
          <label htmlFor={`${id}-n`} className={claseEtiqueta}>
            Número
          </label>
          <input id={`${id}-n`} value={numero} onChange={(e) => setNumero(e.target.value)} className={claseCampo} />
          <label htmlFor={`${id}-u`} className={claseEtiqueta}>
            Autorización (UUID)
          </label>
          <input id={`${id}-u`} value={uuid} onChange={(e) => setUuid(e.target.value)} className={claseCampo} />
          <ErrorEnLinea>{error}</ErrorEnLinea>
          <div>
            <BotonPanel type="submit" variante="secundario" disabled={!serie.trim() || !numero.trim() || !uuid.trim()}>
              Registrar factura emitida
            </BotonPanel>
          </div>
        </form>
      )}
    </div>
  )
}
