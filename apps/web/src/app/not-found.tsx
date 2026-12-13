import Link from 'next/link'
import { Logo } from '@/shared/ui/logo'
import { claseBoton } from '@/shared/ui/boton'

export const metadata = { title: 'No encontramos esa página', robots: { index: false } }

export default function NoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-5 px-6 font-body">
      <Logo className="text-2xl" />
      <h1 className="font-head text-4xl font-bold">No encontramos esa página</h1>
      <p className="text-lg text-mut">Puede que el enlace esté mal escrito o que la página ya no exista.</p>
      <Link href="/" className={claseBoton('principal')}>
        Volver al inicio
      </Link>
    </main>
  )
}
