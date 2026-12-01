import type { TipoCuenta } from '@fixer/domain'
import type { Entorno } from '../config'
import { telefonoOculto } from './secretos'

/**
 * Envío del código de acceso. En producción irá por WhatsApp o SMS (con presupuesto aprobado);
 * por ahora solo existe la consola de desarrollo. La API no conoce el proveedor: recibe uno de estos.
 */
export interface EnviadorCodigos {
  enviar(d: { tipo: TipoCuenta; telefono: string; codigo: string; expiraEn: string }): Promise<void>
}

/**
 * Consola de desarrollo: imprime el código solo con `FIXER_ENTORNO=desarrollo` y en la máquina de
 * quien programa. En piloto y producción no imprime el código ni el teléfono completo.
 */
export function enviadorConsola(
  entorno: Entorno,
  salida: (linea: string) => void = console.info,
): EnviadorCodigos {
  return {
    async enviar({ tipo, telefono, codigo }) {
      if (entorno === 'desarrollo') {
        salida(
          `[acceso] código de ${tipo} para ${telefonoOculto(telefono)}: ${codigo} (solo desarrollo)`,
        )
        return
      }
      salida(
        `[acceso] sin envío real configurado: el código de ${tipo} no salió por WhatsApp ni SMS`,
      )
    },
  }
}
