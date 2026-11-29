import Link from 'next/link'
import { Logo } from '@/shared/ui/logo'
import { ENLACES, PIE } from '../content/textos'

function IconoWhatsApp() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.3 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2Zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.6.3 2.7 2.7 0 0 0-.9 2c0 1.2.9 2.3 1 2.5.1.2 1.7 2.6 4.2 3.7 1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.5-.4Z" />
    </svg>
  )
}

/** Pie de página: WhatsApp de atención, términos y privacidad. */
export function Pie() {
  return (
    <footer className="bg-bg pt-16 pb-28 md:pt-20 md:pb-16">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 md:flex-row md:items-end md:justify-between md:px-8">
        <div>
          <Logo className="text-2xl" />
          <p className="mt-4 text-mut">{PIE.derechos}</p>
        </div>
        <ul className="flex flex-col gap-4 font-semibold sm:flex-row sm:flex-wrap sm:gap-8">
          <li>
            <Link href={ENLACES.miHogar} className="rounded text-ink hover:text-anil">
              Mi hogar
            </Link>
          </li>
          <li>
            <Link href={`${ENLACES.ingresar}?equipo=1`} className="rounded text-ink hover:text-anil">
              Panel del equipo
            </Link>
          </li>
          <li>
            <a
              href={ENLACES.whatsapp}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-2 rounded text-ink hover:text-anil"
            >
              <IconoWhatsApp />
              {PIE.whatsapp}
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
          </li>
          <li>
            <Link href={ENLACES.trabaja} className="rounded text-ink hover:text-anil">
              Trabaja con Fixer
            </Link>
          </li>
          <li>
            <Link href={ENLACES.terminos} className="rounded text-ink hover:text-anil">
              {PIE.terminos}
            </Link>
          </li>
          <li>
            <Link href={ENLACES.privacidad} className="rounded text-ink hover:text-anil">
              {PIE.privacidad}
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  )
}
