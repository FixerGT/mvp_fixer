'use client'

import {
  FIXO_CONFIG,
  comprobanteActual,
  cotizacionVigente,
  formatoFechaHora,
  formatoQ,
  puede,
  type Comprobante,
  type Solicitud,
  type TIPOS_COMPROBANTE,
} from '@fixer/domain'
import { useId, useState } from 'react'
import { ETIQUETA_COMPROBANTE } from '@/features/bitacora/model/cambios'
import {
  BotonPanel,
  Dialogo,
  ErrorEnLinea,
  Pendiente,
  PieAcciones,
  Seccion,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useEjecutar } from '@/features/panel-shell/hooks/use-ejecutar'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { ARCHIVO_DE_EJEMPLO, etiquetaTipo, formatoTamano } from '../model/archivo'

type TipoComprobante = (typeof TIPOS_COMPROBANTE)[number]

const COLOR: Record<Comprobante['estado'], string> = {
  en_revision: 'bg-sol-l text-sol-d',
  verificado: 'bg-ok-l text-ok',
  rechazado: 'bg-coral-l text-coral-d',
}

/** Pago por transferencia: el equipo revisa el comprobante y lo verifica o rechaza con motivo. */
export function Pago({ s, principal }: { s: Solicitud; principal: boolean }) {
  const { actor } = usePanel()
  const actual = comprobanteActual(s)
  const vigente = cotizacionVigente(s)
  const puedeRevisar = puede(s, 'verificar_comprobante', actor.tipo, FIXO_CONFIG).ok
  const puedeRegistrar = puede(s, 'subir_comprobante', actor.tipo, FIXO_CONFIG).ok
  const revision = useEjecutar(s.id)
  const [rechazando, setRechazando] = useState(false)
  const [registrando, setRegistrando] = useState(false)
  const anteriores = s.comprobantes.slice(0, -1).reverse()

  if (!actual && ['solicitada', 'cotizada'].includes(s.estado)) {
    return (
      <Seccion id="pago" titulo="Pago">
        <Pendiente>El pago se pide cuando el cliente acepte la cotización.</Pendiente>
      </Seccion>
    )
  }

  return (
    <Seccion
      id="pago"
      titulo="Pago"
      acciones={
        vigente ? (
          <p className="text-[13px] text-mut">
            A pagar:{' '}
            <strong className="font-semibold text-ink tabular-nums">
              {formatoQ(vigente.montoCentavos)}
            </strong>
          </p>
        ) : undefined
      }
    >
      {actual ? (
        <TarjetaComprobante c={actual} />
      ) : (
        <Pendiente>
          {s.estado === 'cancelada'
            ? 'No se recibió comprobante.'
            : 'Todavía no llega el comprobante del cliente.'}
        </Pendiente>
      )}

      {puedeRevisar && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <BotonPanel
            variante="peligro"
            onClick={() => setRechazando(true)}
            disabled={revision.ocupado}
          >
            Rechazar
          </BotonPanel>
          <BotonPanel
            variante={principal ? 'principal' : 'secundario'}
            disabled={revision.ocupado}
            onClick={() =>
              revision.ejecutar(
                { tipo: 'verificar_comprobante' },
                'Pago verificado. Ya puedes asignar a alguien.',
              )
            }
          >
            Verificar pago
          </BotonPanel>
        </div>
      )}
      <ErrorEnLinea>{revision.error}</ErrorEnLinea>

      {puedeRegistrar && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-soft px-3 py-2">
          <p className="text-mut">
            {actual?.estado === 'rechazado'
              ? 'Pídele al cliente otro comprobante. Si te lo manda por WhatsApp, regístralo aquí.'
              : '¿El cliente lo mandó por WhatsApp?'}
          </p>
          <BotonPanel onClick={() => setRegistrando(true)}>Registrar comprobante</BotonPanel>
        </div>
      )}

      {anteriores.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-anil">
            Comprobantes anteriores ({anteriores.length})
          </summary>
          <ol className="mt-2 space-y-2">
            {anteriores.map((c) => (
              <li key={c.subidoEn}>
                <TarjetaComprobante c={c} atenuada />
              </li>
            ))}
          </ol>
        </details>
      )}

      <DialogoRechazo
        abierto={rechazando}
        alCerrar={() => setRechazando(false)}
        ocupado={revision.ocupado}
        alRechazar={async (motivo) => {
          const ok = await revision.ejecutar(
            { tipo: 'rechazar_comprobante', motivo },
            'Comprobante rechazado. Avísale al cliente por WhatsApp.',
          )
          if (ok) setRechazando(false)
          return ok
        }}
      />
      <DialogoRegistrar s={s} abierto={registrando} alCerrar={() => setRegistrando(false)} />
    </Seccion>
  )
}

function TarjetaComprobante({ c, atenuada = false }: { c: Comprobante; atenuada?: boolean }) {
  return (
    <div className={`rounded-control border border-line px-3 py-2 ${atenuada ? 'opacity-75' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 truncate font-semibold">{c.nombreArchivo}</p>
        <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${COLOR[c.estado]}`}>
          {ETIQUETA_COMPROBANTE[c.estado]}
        </span>
      </div>
      <p className="text-[12.5px] text-mut">
        {etiquetaTipo(c.tipoMime)} · {formatoTamano(c.tamanoBytes)} · recibido{' '}
        <time dateTime={c.subidoEn}>{formatoFechaHora(c.subidoEn)}</time>
      </p>
      {c.estado === 'rechazado' && c.motivoRechazo && (
        <p className="mt-1 text-coral-d">
          <span className="font-semibold">Motivo:</span> {c.motivoRechazo}
        </p>
      )}
      {c.revisadoPor && c.revisadoEn && (
        <p className="text-[12.5px] text-mut">
          Revisó {c.revisadoPor.nombre} ·{' '}
          <time dateTime={c.revisadoEn}>{formatoFechaHora(c.revisadoEn)}</time>
        </p>
      )}
      <p className="mt-1 text-[12px] text-mut italic">
        Archivo simulado en la demo: no se guarda el archivo.
      </p>
    </div>
  )
}

function DialogoRechazo({
  abierto,
  alCerrar,
  alRechazar,
  ocupado,
}: {
  abierto: boolean
  alCerrar: () => void
  alRechazar: (motivo: string) => Promise<boolean>
  ocupado: boolean
}) {
  const [motivo, setMotivo] = useState('')
  const [falta, setFalta] = useState(false)
  const id = useId()
  return (
    <Dialogo
      abierto={abierto}
      alCerrar={() => {
        setMotivo('')
        setFalta(false)
        alCerrar()
      }}
      titulo="Rechazar comprobante"
      descripcion="El cliente verá el motivo en su enlace de seguimiento y podrá subir otro."
    >
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault()
          if (motivo.trim().length < 3) {
            setFalta(true)
            return
          }
          if (await alRechazar(motivo.trim())) setMotivo('')
        }}
      >
        <label htmlFor={id} className={claseEtiqueta}>
          Motivo (obligatorio)
        </label>
        <textarea
          id={id}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          rows={3}
          maxLength={300}
          required
          aria-invalid={falta || undefined}
          placeholder="Ej.: El monto no coincide con la cotización"
          className={claseCampo}
        />
        {falta && <ErrorEnLinea>Escribe el motivo del rechazo.</ErrorEnLinea>}
        <PieAcciones>
          <BotonPanel onClick={alCerrar}>Cancelar</BotonPanel>
          <BotonPanel type="submit" variante="peligro" disabled={ocupado}>
            Rechazar comprobante
          </BotonPanel>
        </PieAcciones>
      </form>
    </Dialogo>
  )
}

function DialogoRegistrar({
  s,
  abierto,
  alCerrar,
}: {
  s: Solicitud
  abierto: boolean
  alCerrar: () => void
}) {
  const { ejecutar, error, ocupado } = useEjecutar(s.id)
  const [archivo, setArchivo] = useState<{
    nombre: string
    tipoMime: TipoComprobante
    tamanoBytes: number
  } | null>(null)
  const id = useId()
  return (
    <Dialogo
      abierto={abierto}
      alCerrar={() => {
        setArchivo(null)
        alCerrar()
      }}
      titulo="Registrar comprobante"
      descripcion="Para cuando el cliente manda la foto de la transferencia por WhatsApp. En la demo solo se guardan el nombre, el tipo y el tamaño."
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const ok = await ejecutar(
            { tipo: 'subir_comprobante', archivo: archivo ?? ARCHIVO_DE_EJEMPLO },
            'Comprobante registrado. Revísalo y verifícalo.',
          )
          if (ok) {
            setArchivo(null)
            alCerrar()
          }
        }}
      >
        <label htmlFor={id} className={claseEtiqueta}>
          Foto o PDF del comprobante (opcional)
        </label>
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0]
            // El tipo y el tamaño los valida el dominio (archivoComprobanteSchema) al registrar.
            setArchivo(
              f
                ? { nombre: f.name, tipoMime: f.type as TipoComprobante, tamanoBytes: f.size }
                : null,
            )
          }}
          className="block w-full text-[13px] file:mr-3 file:rounded-full file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:font-semibold"
        />
        <p className="mt-2 text-[12.5px] text-mut">
          {archivo
            ? `${archivo.nombre} · ${formatoTamano(archivo.tamanoBytes)}`
            : `Si no adjuntas nada, se registra un archivo de ejemplo (${ARCHIVO_DE_EJEMPLO.nombre}).`}
        </p>
        <ErrorEnLinea>{error}</ErrorEnLinea>
        <PieAcciones>
          <BotonPanel onClick={alCerrar}>Cancelar</BotonPanel>
          <BotonPanel type="submit" variante="principal" disabled={ocupado}>
            Registrar
          </BotonPanel>
        </PieAcciones>
      </form>
    </Dialogo>
  )
}
