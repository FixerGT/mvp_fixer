'use client'

import { useConsulta } from '@/shared/lib/repositorio'

/**
 * Lo que ve la persona del personal de sus calificaciones: promedio, cuántas y qué etiquetas se
 * repiten. Nunca quién calificó ni los comentarios.
 */
export function MiCalificacion({ proveedorId }: { proveedorId: string }) {
  const c = useConsulta(`calificacion:${proveedorId}`, (r) => r.calificacionProveedor(proveedorId))
  if (!c || c.servicios === 0) return null

  return (
    <section aria-labelledby="mi-calificacion" className="rounded-card border border-line bg-white p-4">
      <h2 id="mi-calificacion" className="font-ui text-[18px] font-bold text-ink">
        Tu calificación
      </h2>
      <p className="mt-2 flex items-baseline gap-2">
        {c.promedio != null ? (
          <>
            <span className="text-[28px] font-bold text-ink tabular-nums">{c.promedio.toFixed(1)}</span>
            <span className="text-[15px] text-mut">
              de 5 · {c.calificaciones === 1 ? '1 calificación' : `${c.calificaciones} calificaciones`}
            </span>
          </>
        ) : (
          <span className="text-[15px] text-mut">Todavía no te califican.</span>
        )}
      </p>
      <p className="text-[15px] text-mut">
        {c.servicios === 1 ? '1 servicio terminado' : `${c.servicios} servicios terminados`}
      </p>
      {c.etiquetas.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Lo que más destacan">
          {c.etiquetas.slice(0, 4).map((e) => (
            <li key={e.etiqueta} className="rounded-full bg-anil-l px-3 py-1 text-sm font-semibold text-anil-d">
              {e.etiqueta} · {e.veces}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
