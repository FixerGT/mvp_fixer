import type { EfectoMotivo, MotivoSugerencia } from '@fixer/domain'

const COLOR: Record<EfectoMotivo, string> = {
  a_favor: 'bg-ok-l text-ok',
  en_contra: 'bg-sol-l text-sol-d',
  impide: 'bg-coral-l text-coral-d',
  neutro: 'bg-soft text-ink',
}

/** Por qué se sugiere (o no) a una persona: chips cortos con color según el efecto. */
export function Motivos({ motivos, className = '' }: { motivos: readonly MotivoSugerencia[]; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-1 ${className}`} aria-label="Motivos">
      {motivos.map((m) => (
        <li
          key={m.texto}
          className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${COLOR[m.efecto]}`}
        >
          {m.texto}
        </li>
      ))}
    </ul>
  )
}
