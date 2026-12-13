/**
 * Puerto de los proveedores de modelo. Contrato propio y neutral: Sofía solo habla con esto, y
 * cada adaptador lo traduce a su API. Así el modelo se elige y se cambia por configuración.
 */

export interface HerramientaLLM {
  nombre: string
  descripcion: string
  /** JSON Schema del objeto de argumentos (type: 'object'). */
  esquema: Record<string, unknown>
}

export interface LlamadaHerramienta {
  id: string
  nombre: string
  argumentos: unknown
}

export interface ResultadoHerramienta {
  id: string
  nombre: string
  contenido: string
  esError?: boolean
}

export type MensajeLLM =
  | { rol: 'usuario'; texto: string }
  | {
      rol: 'asistente'
      texto: string
      llamadas?: LlamadaHerramienta[]
      /** Lo que devolvió el proveedor, para reenviarlo tal cual a ese mismo proveedor en la misma vuelta. */
      crudo?: { proveedor: string; datos: unknown }
    }
  | { rol: 'herramientas'; resultados: ResultadoHerramienta[] }

export interface PeticionLLM {
  /** Instrucciones y base de conocimiento. Es estable entre peticiones: los proveedores la guardan en caché. */
  sistema: string
  mensajes: MensajeLLM[]
  herramientas: HerramientaLLM[]
  maxTokens: number
  tiempoMaxMs: number
}

export type MotivoFin = 'fin' | 'herramientas' | 'tope'

export interface RespuestaLLM {
  texto: string
  llamadas: LlamadaHerramienta[]
  tokens: { entrada: number; salida: number; cache: number }
  motivoFin: MotivoFin
  /** Para reenviarlo a este mismo proveedor (ver `MensajeLLM`). */
  crudo?: { proveedor: string; datos: unknown }
}

export interface ProveedorLLM {
  /** Id de la entrada de la cadena (`SOFIA_LLM_CADENA`). */
  readonly id: string
  readonly modelo: string
  readonly precioEntradaUsdMtok: number
  readonly precioSalidaUsdMtok: number
  responder(p: PeticionLLM): Promise<RespuestaLLM>
}

export type TipoErrorLLM = 'tiempo' | 'limite' | 'servidor' | 'rechazo' | 'salida_invalida' | 'autenticacion' | 'otro'

export class ErrorLLM extends Error {
  constructor(
    readonly tipo: TipoErrorLLM,
    mensaje: string,
  ) {
    super(mensaje)
  }
}

/** Costo en millonésimas de dólar (enteros: sin errores de redondeo al sumar el día). */
export function costoMicroUsd(
  t: { entrada: number; salida: number },
  p: Pick<ProveedorLLM, 'precioEntradaUsdMtok' | 'precioSalidaUsdMtok'>,
): number {
  // US$ por millón de tokens = micro-US$ por token.
  return Math.round(t.entrada * p.precioEntradaUsdMtok + t.salida * p.precioSalidaUsdMtok)
}
