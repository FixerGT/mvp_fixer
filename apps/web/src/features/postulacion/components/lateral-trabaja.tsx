import { EquipoFixer } from '@/features/landing/components/ilustraciones/equipo-fixer'
import { TRABAJA } from '../content/textos'

export function LateralTrabaja() {
  const { lateral } = TRABAJA
  return (
    <aside className="rounded-card border border-line bg-anil-l/60 p-6 md:p-8">
      <EquipoFixer className="mx-auto h-auto w-full max-w-[280px]" />
      <h2 className="mt-6 font-head text-2xl text-ink">{lateral.titulo}</h2>
      <ul className="mt-6 flex flex-col gap-5">
        {lateral.puntos.map((p) => (
          <li key={p.titulo}>
            <p className="font-ui font-bold text-ink">{p.titulo}</p>
            <p className="mt-1 text-mut">{p.texto}</p>
          </li>
        ))}
      </ul>
    </aside>
  )
}