'use client'

import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-5 px-6 font-body">
      <h1 className="font-head text-4xl font-bold">Algo salió mal</h1>
      <p className="text-lg text-mut">No pudimos mostrar esta página. Intenta de nuevo; si sigue igual, escríbenos a atencion@fixer.gt.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={claseBoton('principal')}>
          Intentar de nuevo
        </button>
        <Link href="/" className={claseBoton('secundario')}>
          Volver al inicio
        </Link>
      </div>
    </main>
  )
}
