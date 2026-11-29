import type { Metadata } from 'next'
import { AvisoDemo } from '@/shared/ui/aviso-demo'
import { Logo } from '@/shared/ui/logo'

export const metadata: Metadata = {
  title: 'Mis servicios',
  robots: { index: false, follow: false },
}

/** Marco de la vista del personal: pensado para el teléfono, con letra grande. */
export default function LayoutPersonal({ children }: LayoutProps<'/personal'>) {
  return (
    <div className="min-h-dvh bg-bg font-ui text-[18px] text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-14 w-full max-w-xl items-center justify-between gap-3 px-4">
          <span className="inline-flex items-center text-[20px]">
            <Logo />
          </span>
          <AvisoDemo />
        </div>
      </header>
      <main id="contenido">{children}</main>
    </div>
  )
}
