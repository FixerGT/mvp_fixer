import Link from 'next/link'
import type { ReactNode } from 'react'

/** Fragmento marcado como pendiente de confirmar con FIXER. */
function Pendiente({ texto }: { texto: string }) {
  return (
    <span className="inline rounded-md border border-sol-d/40 bg-sol-l px-1.5 py-0.5 text-[0.92em] text-ink">
      <span className="sr-only">Pendiente de confirmar con FIXER: </span>
      <span aria-hidden className="font-semibold text-sol-d">
        Pendiente de confirmar con FIXER
      </span>
      {' · '}
      {texto}
    </span>
  )
}

/** Párrafo con enlaces internos y corchetes resueltos. */
export function TextoLegal({ texto }: { texto: string }) {
  const partes: ReactNode[] = []
  const re = /\[([^\]]+)\]/g
  let ultimo = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index))
    partes.push(<Pendiente key={`p-${i++}`} texto={m[1] ?? ''} />)
    ultimo = m.index + m[0].length
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo))

  const conEnlaces = partes.flatMap((p, idx) => {
    if (typeof p !== 'string') return [p]
    const trozos: ReactNode[] = []
    const reLink = /(\/terminos|\/privacidad)/g
    let u = 0
    let lm: RegExpExecArray | null
    const s = p
    while ((lm = reLink.exec(s))) {
      if (lm.index > u) trozos.push(s.slice(u, lm.index))
      const href = lm[1] as '/terminos' | '/privacidad'
      const etiqueta = href === '/terminos' ? 'Términos' : 'Política de privacidad'
      trozos.push(
        <Link key={`l-${idx}-${lm.index}`} href={href} className="font-semibold text-anil underline underline-offset-[3px]">
          {etiqueta}
        </Link>,
      )
      u = lm.index + lm[0].length
    }
    if (u < s.length) trozos.push(s.slice(u))
    return trozos.length ? trozos : [p]
  })

  return <>{conEnlaces}</>
}