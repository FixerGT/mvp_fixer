'use client'

import { useEnCliente } from '@/shared/lib/en-cliente'

/**
 * Script en línea que corre una sola vez, antes de la primera pintura, cuando la página llega
 * del servidor. En navegaciones del lado del cliente no se ejecuta (React nunca corre los scripts
 * que crea él mismo); para que React no avise, ahí se pinta como bloque de datos (`text/plain`).
 *
 * El tipo sale de `useEnCliente()` y no de `typeof window`: al hidratar vale lo mismo que en el
 * servidor (no hay diferencia de atributos) y después cambia sin efecto, porque el script ya corrió.
 */
export function ScriptEnLinea({ codigo }: { codigo: string }) {
  const enCliente = useEnCliente()
  return (
    <script
      type={enCliente ? 'text/plain' : 'text/javascript'}
      dangerouslySetInnerHTML={{ __html: codigo }}
    />
  )
}
