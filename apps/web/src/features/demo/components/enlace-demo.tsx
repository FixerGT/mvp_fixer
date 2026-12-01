import Link from 'next/link'
import { RUTAS, modoPrueba } from '@/shared/lib/rutas'

/** Enlace discreto a `/demo`. Solo existe en modo de prueba. */
export function EnlaceDemo({ className = '' }: { className?: string }) {
  if (!modoPrueba()) return null
  return (
    <p className={`text-center text-[14px] text-mut ${className}`}>
      <Link
        href={RUTAS.demo}
        className="inline-flex min-h-11 items-center rounded-control px-2 font-semibold text-anil underline-offset-2 hover:underline"
      >
        Ver el recorrido de prueba
      </Link>
    </p>
  )
}
