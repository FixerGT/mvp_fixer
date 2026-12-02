'use client'

import {
  FIXO_CONFIG,
  formatoFechaHora,
  formatoFechaServicio,
  etiquetaTurno,
  puede,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import Link from 'next/link'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { LlegadaCliente } from '@/features/seguimiento/components/tarjeta-llegada'
import { queSigue } from '@/features/seguimiento/model/que-sigue'
import { nombreDePila } from '@/features/seguimiento/model/seguimiento'
import { Seccion } from '@/shared/ui/seccion'
import { claseBoton } from '@/shared/ui/boton'
import { ConfirmacionServicio } from './confirmacion-servicio'

export function ProximoServicio({
  solicitud: s,
  proveedor,
}: {
  solicitud: Solicitud
  proveedor: Proveedor | undefined
}) {
  const ahora = useAhora().toISOString()
  if (s.estado === 'finalizada' && puede(s, 'confirmar_servicio', 'cliente', FIXO_CONFIG).ok) {
    return <ConfirmacionServicio solicitud={s} proveedor={proveedor} />
  }

  return (
    <Seccion className="p-6">
      <h2 className="font-head text-[22px] font-bold text-ink">Tu próximo servicio</h2>
      <p className="mt-2 text-[17px] font-semibold text-ink">
        {formatoFechaServicio(s.fecha)} · {etiquetaTurno(s.turno)}
      </p>
      <p className="mt-2 text-[15px] text-mut">
        {queSigue(s, ahora, proveedor ? nombreDePila(proveedor.nombre) : null)}
      </p>

      {proveedor && (s.estado === 'asignada' || s.estado === 'en_curso') && (
        <div className="mt-6 flex items-center gap-3">
          <span
            aria-hidden
            className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-sol-l text-lg font-bold text-sol-d"
          >
            {proveedor.foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={proveedor.foto} alt="" className="h-full w-full object-cover" />
            ) : (
              nombreDePila(proveedor.nombre).charAt(0)
            )}
          </span>
          <div>
            <p className="font-semibold text-ink">{nombreDePila(proveedor.nombre)}</p>
            {proveedor.identidadVerificadaEn && (
              <p className="text-[14px] text-ok">Identidad verificada</p>
            )}
          </div>
        </div>
      )}

      {s.estado === 'asignada' && (
        <div className="mt-6">
          <LlegadaCliente
            solicitud={s}
            nombre={proveedor ? nombreDePila(proveedor.nombre) : 'tu personal'}
          />
        </div>
      )}

      <Link href={`/mi-hogar/servicios/${s.id}`} className={claseBoton('secundario', 'mt-6 w-full')}>
        Ver detalle
      </Link>
    </Seccion>
  )
}

export function AlertaLlegadaDudosa({
  solicitud: s,
  proveedor,
  onReclamar,
}: {
  solicitud: Solicitud
  proveedor: Proveedor | undefined
  onReclamar: () => void
}) {
  const llegada = s.verificacion.llegada
  if (!llegada || llegada.confianza !== 'baja' || s.estado === 'cerrada' || s.estado === 'cancelada') {
    return null
  }
  const nombre = proveedor ? nombreDePila(proveedor.nombre) : 'Tu proveedor'
  const hora = formatoFechaHora(llegada.en)
  return (
    <div className="rounded-card border border-coral/40 bg-coral-l p-4">
      <p className="text-[15px] text-ink">
        {nombre} marcó que llegó a las {hora}. ¿No es así?
      </p>
      <button
        type="button"
        onClick={onReclamar}
        className="mt-3 text-[15px] font-semibold text-coral-d underline underline-offset-4"
      >
        Abrir un reclamo
      </button>
    </div>
  )
}