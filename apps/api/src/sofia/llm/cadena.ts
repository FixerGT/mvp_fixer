import type { ConfigSofia } from '../../config'
import { crearAnthropic } from './anthropic'
import { crearOpenAiCompatible } from './openai-compatible'
import { ErrorLLM, type PeticionLLM, type ProveedorLLM, type RespuestaLLM } from './puerto'

/**
 * Cadena de proveedores con disyuntor. Prueba en orden; pasa al siguiente si hay tiempo agotado,
 * 429, 5xx, rechazo, salida inválida o argumentos que no validan. Un proveedor con 3 fallos
 * seguidos se aparta 2 minutos y luego se prueba con una sola llamada. El historial y las
 * herramientas son los mismos para todos: cambiar a mitad de conversación no pierde contexto.
 */

export const FALLOS_PARA_ABRIR = 3
export const ESPERA_DISYUNTOR_MS = 2 * 60_000

export interface RespuestaDeCadena extends RespuestaLLM {
  proveedor: ProveedorLLM
}

export class CadenaAgotada extends Error {
  constructor(readonly fallos: { id: string; tipo: string }[]) {
    super('Ningún proveedor de modelo pudo responder.')
  }
}

interface Estado {
  fallosSeguidos: number
  abiertoHasta: number
  probando: boolean
}

export interface Cadena {
  responder(
    p: PeticionLLM,
    /** Revisa la respuesta (por ejemplo, que los argumentos de las herramientas validen). Devuelve el motivo si no sirve. */
    validar?: (r: RespuestaLLM) => string | null,
  ): Promise<RespuestaDeCadena>
  /** Para el panel y las pruebas: cómo va cada proveedor. */
  estado(): { id: string; abierto: boolean; fallosSeguidos: number }[]
}

export function crearCadena(proveedores: readonly ProveedorLLM[], ahora: () => number = Date.now): Cadena {
  const estados = new Map<string, Estado>(proveedores.map((p) => [p.id, { fallosSeguidos: 0, abiertoHasta: 0, probando: false }]))

  function puedeProbar(id: string): boolean {
    const e = estados.get(id)!
    if (e.fallosSeguidos < FALLOS_PARA_ABRIR) return true
    if (ahora() < e.abiertoHasta) return false
    // Medio abierto: una sola llamada de prueba a la vez.
    if (e.probando) return false
    e.probando = true
    return true
  }
  function acierto(id: string) {
    Object.assign(estados.get(id)!, { fallosSeguidos: 0, abiertoHasta: 0, probando: false })
  }
  function fallo(id: string) {
    const e = estados.get(id)!
    e.fallosSeguidos++
    e.probando = false
    if (e.fallosSeguidos >= FALLOS_PARA_ABRIR) e.abiertoHasta = ahora() + ESPERA_DISYUNTOR_MS
  }

  return {
    async responder(p, validar) {
      const fallos: { id: string; tipo: string }[] = []
      for (const prov of proveedores) {
        if (!puedeProbar(prov.id)) {
          fallos.push({ id: prov.id, tipo: 'disyuntor_abierto' })
          continue
        }
        try {
          const r = await prov.responder(p)
          const motivo = validar?.(r)
          if (motivo) throw new ErrorLLM('salida_invalida', motivo)
          acierto(prov.id)
          return { ...r, proveedor: prov }
        } catch (e) {
          fallo(prov.id)
          fallos.push({ id: prov.id, tipo: e instanceof ErrorLLM ? e.tipo : 'otro' })
        }
      }
      throw new CadenaAgotada(fallos)
    },
    estado: () =>
      proveedores.map((p) => {
        const e = estados.get(p.id)!
        return { id: p.id, abierto: e.fallosSeguidos >= FALLOS_PARA_ABRIR && ahora() < e.abiertoHasta, fallosSeguidos: e.fallosSeguidos }
      }),
  }
}

/** La cadena de `SOFIA_LLM_CADENA`, en el orden en que se escribió, sin las entradas apagadas. */
export function cadenaDeConfig(c: ConfigSofia): Cadena {
  const proveedores = c.cadena
    .filter((x) => x.activo)
    .map((x) => (x.adaptador === 'anthropic' ? crearAnthropic(x) : crearOpenAiCompatible(x)))
  return crearCadena(proveedores)
}
