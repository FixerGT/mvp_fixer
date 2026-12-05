import { CHAT } from '../content/textos'

/** Burbuja con los mensajes sin leer. Se lee como «, 2 mensajes sin leer». */
export function Contador({ n }: { n: number }) {
  if (n <= 0) return null
  return (
    <>
      <span
        aria-hidden
        className="inline-grid min-w-6 place-items-center rounded-full bg-coral-d px-1.5 text-[13px] leading-6 font-bold text-white"
      >
        {n > 99 ? '99+' : n}
      </span>
      <span className="sr-only">, {CHAT.noLeidos(n)}</span>
    </>
  )
}
