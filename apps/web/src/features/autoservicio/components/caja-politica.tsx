import type { TextoPolitica } from '../model/politica'

/** Lo que va a pasar, antes de confirmar. Si cuesta, se resalta. */
export function CajaPolitica({ texto, id }: { texto: TextoPolitica; id?: string }) {
  return (
    <div
      id={id}
      className={`rounded-control border px-4 py-3 text-[15px] ${
        texto.conCargo ? 'border-coral-d/30 bg-coral-l text-ink' : 'border-line bg-soft text-ink'
      }`}
    >
      <p className={`font-semibold ${texto.conCargo ? 'text-coral-d' : ''}`}>{texto.titulo}</p>
      {texto.detalle && <p className="mt-1 text-mut">{texto.detalle}</p>}
    </div>
  )
}
