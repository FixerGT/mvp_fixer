import type { Politica } from '@fixer/domain'
import { Bloque, Lista } from './marco-publico'

export function Politicas({ bloques }: { bloques: Politica[] }) {
  return (
    <>
      {bloques.map((b) => (
        <Bloque key={b.titulo} titulo={b.titulo}>
          <Lista items={b.puntos} />
        </Bloque>
      ))}
    </>
  )
}
