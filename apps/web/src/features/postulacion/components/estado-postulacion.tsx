'use client'

import { ETIQUETA_ETAPA, formatoFechaHora, type EtapaPostulacion } from '@fixer/domain'
import Link from 'next/link'
import { Suspense } from 'react'
import { ENTRADAS } from '@/features/acceso/content/textos'
import { EntrarConCodigo } from '@/features/acceso/components/entrar-con-codigo'
import { useSalir } from '@/features/acceso/hooks/use-salir'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useEnCliente } from '@/shared/lib/en-cliente'
import { useConsulta } from '@/shared/lib/repositorio'
import { RUTAS } from '@/shared/lib/rutas'
import { Alerta } from '@/shared/ui/alerta'
import { claseBoton } from '@/shared/ui/boton'

/** Lo que le decimos a quien se postuló. En tú: el camino del equipo habla de otra persona. */
const COMO_VA: Record<EtapaPostulacion, string> = {
  nueva: 'La recibimos. Todavía no la abrimos.',
  en_revision: 'Estamos viendo tu experiencia y tu CV.',
  entrevista: 'Ya hay una cita para conocerte.',
  aprobada: 'Ya puedes entrar a Mis servicios.',
  rechazada: 'No sigue.',
}

/** Teléfono + código, y después solo la referencia y la etapa. Sin notas ni CV. */
export function VistaEstadoPostulacion() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-mut">Cargando…</p>}>
      <Contenido />
    </Suspense>
  )
}

function Contenido() {
  const sesion = useSesion()
  const enCliente = useEnCliente()
  if (!enCliente) return <p className="p-8 text-center text-mut">Cargando…</p>
  if (sesion?.tipo === 'postulante') return <ComoVa token={sesion.token} />
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-8 pb-16 font-ui">
      <EntrarConCodigo tipo="postulante" textos={ENTRADAS.postulante} siguiente={RUTAS.estadoPostulacion} />
    </main>
  )
}

function ComoVa({ token }: { token?: string }) {
  const salir = useSalir(RUTAS.estadoPostulacion)
  const estado = useConsulta(`postulacion-mia:${token ?? 'cookie'}`, (r) => r.estadoPostulacionPropia(token))
  if (estado === undefined) return <p className="p-8 text-center text-mut">Cargando…</p>
  if (!estado.ok) return <Alerta mensaje={estado.error.mensaje} className="mx-auto max-w-md p-8" />
  const { nombre, postulaciones } = estado.valor
  return (
    <main className="mx-auto w-full max-w-lg px-4 pt-8 pb-16 font-ui">
      <h1 className="font-head text-[28px] font-bold text-ink">Hola, {nombre}</h1>
      <p className="mt-2 text-[17px] text-mut">Así va tu postulación.</p>
      <ul className="mt-6 grid gap-3">
        {postulaciones.map((p) => (
          <li key={p.referencia} className="rounded-card border border-line bg-white p-4">
            <p className="font-mono text-[18px] font-bold tracking-wide text-anil">{p.referencia}</p>
            <p className="mt-2 font-semibold text-ink">{ETIQUETA_ETAPA[p.etapa]}</p>
            <p className="mt-1 text-[15px] text-ink">{COMO_VA[p.etapa]}</p>
            <p className="mt-2 text-[14px] text-mut">
              Actualizada el <time dateTime={p.actualizadaEn}>{formatoFechaHora(p.actualizadaEn)}</time>
            </p>
            {p.etapa === 'aprobada' && (
              <Link href={RUTAS.entrarPersonal} className={claseBoton('principal', 'mt-4 w-full')}>
                Entrar a Mis servicios
              </Link>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => void salir()}
        className="mt-8 inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-4"
      >
        Cerrar sesión
      </button>
    </main>
  )
}
