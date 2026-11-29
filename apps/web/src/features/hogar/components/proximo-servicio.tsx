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
import { SIGUIENTE_PASO } from '@/features/seguimiento/content/textos'
import { nombreDePila } from '@/features/seguimiento/model/seguimiento'
import { Seccion } from '@/shared/ui/seccion'
import { Boton } from '@/shared/ui/boton'
import { ConfirmacionServicio } from './confirmacion-servicio'

export function ProximoServicio({
  solicitud: s,
  proveedor,
}: {
  solicitud: Solicitud
  proveedor: Proveedor | undefined
}) {
  if (s.estado === 'finalizada' && puede(s, 'confirmar_servicio', 'cliente', FIXO_CONFIG).ok) {
    return <ConfirmacionServicio solicitud={s} proveedor={proveedor} />
  }

  const codigo = s.verificacion.codigoLlegada
  const muestraCodigo =
    (s.estado === 'asignada' || s.estado === 'en_curso') && codigo.length === 4

  return (
    <Seccion className="p-6">
      <p className="font-ui text-[15px] font-semibold text-mut">Próximo servicio</p>
      <p className="mt-2 font-head text-[22px] font-bold text-ink">
        {formatoFechaServicio(s.fecha)} · {etiquetaTurno(s.turno)}
      </p>
      <p className="mt-2 text-[15px] text-mut">{SIGUIENTE_PASO[s.estado]}</p>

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

      {muestraCodigo && (
        <div className="mt-6">
          <p className="text-[14px] font-semibold text-mut">Código de llegada</p>
          <p className="mt-1 font-head text-[32px] tracking-[0.2em] text-ink">{codigo}</p>
          <p className="mt-2 text-[14px] text-mut">Compártelo con quien abra.</p>
        </div>
      )}

      <Link href={`/mi-hogar/servicios/${s.id}`} className="mt-6 block">
        <Boton type="button" variante="secundario" className="w-full">
          Ver detalle
        </Boton>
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