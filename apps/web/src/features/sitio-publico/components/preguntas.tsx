import { preguntasFrecuentes } from '@fixer/domain'

/** Preguntas frecuentes con acordeón nativo (teclado y lectores de pantalla sin JavaScript). */
export function Preguntas() {
  return (
    <div className="grid gap-3">
      {preguntasFrecuentes().map((p) => (
        <details key={p.pregunta} className="group rounded-card border border-line bg-white p-4 open:border-anil">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-lg font-bold">
            {p.pregunta}
            <span aria-hidden className="text-anil transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="mt-2 text-[17px] text-mut">{p.respuesta}</p>
        </details>
      ))}
    </div>
  )
}
