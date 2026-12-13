import { z } from 'zod'
import { MUNICIPIO_IDS } from './municipios'
import { esTelefonoGT, normalizarTelefono } from '../util/telefono'

/**
 * Lista de espera: quien vive fuera de las zonas cubiertas deja su nombre y teléfono, y le
 * avisamos cuando lleguemos a su zona.
 */

export const ORIGENES_LISTA_ESPERA = ['web', 'whatsapp', 'equipo'] as const

export interface EntradaListaEspera {
  id: string
  nombre: string
  telefono: string
  municipioId: string
  zona: number | null
  origen: (typeof ORIGENES_LISTA_ESPERA)[number]
  creadaEn: string
  /** Cuándo le avisamos que ya llegamos a su zona. */
  avisadaEn: string | null
}

export const nuevaEntradaListaEsperaSchema = z.object({
  nombre: z.string().trim().min(2, 'Escribe tu nombre').max(80),
  telefono: z.string().refine(esTelefonoGT, 'Escribe un teléfono de 8 dígitos'),
  municipioId: z.enum(MUNICIPIO_IDS),
  zona: z.number().int().min(1).max(25).nullish(),
  origen: z.enum(ORIGENES_LISTA_ESPERA).default('web'),
})
export type NuevaEntradaListaEspera = z.output<typeof nuevaEntradaListaEsperaSchema>

/** Quiénes esperan una zona que acaba de abrirse y todavía no tienen aviso. */
export function porAvisar(
  lista: readonly EntradaListaEspera[],
  zonaNueva: { municipioId: string; zona: number },
): EntradaListaEspera[] {
  return lista.filter((e) => e.avisadaEn == null && e.municipioId === zonaNueva.municipioId && e.zona === zonaNueva.zona)
}

/** Cuántos esperan cada zona (para decidir a dónde crecer). */
export function demandaPorZona(lista: readonly EntradaListaEspera[]): Array<{ municipioId: string; zona: number | null; total: number }> {
  const mapa = new Map<string, { municipioId: string; zona: number | null; total: number }>()
  for (const e of lista) {
    const k = `${e.municipioId}:${e.zona ?? ''}`
    const x = mapa.get(k) ?? { municipioId: e.municipioId, zona: e.zona, total: 0 }
    x.total += 1
    mapa.set(k, x)
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total)
}

/** El mismo teléfono en la misma zona no se anota dos veces. */
export function yaEstaEnLista(lista: readonly EntradaListaEspera[], e: { telefono: string; municipioId: string; zona: number | null }): boolean {
  const tel = normalizarTelefono(e.telefono)
  return lista.some((x) => normalizarTelefono(x.telefono) === tel && x.municipioId === e.municipioId && x.zona === e.zona)
}
