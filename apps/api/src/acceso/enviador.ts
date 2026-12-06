import type { TipoCuenta } from '@fixer/domain'
import type { ConfigApi, Entorno } from '../config'
import { enviadorResend } from './correo'
import { telefonoOculto } from './secretos'

/** Lo que hay que mandar. `correo` es el de la cuenta, si tiene; el enviador no lo busca. */
export interface PedidoCodigo {
  tipo: TipoCuenta
  telefono: string
  codigo: string
  expiraEn: string
  correo: string | null
}

/**
 * Envío del código de acceso. WhatsApp es el camino de la clienta y todavía no está.
 * El correo (Resend) queda preparado y apagado sin llave. La API no conoce el proveedor.
 */
export interface EnviadorCodigos {
  enviar(d: PedidoCodigo): Promise<void>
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

/** Consola de desarrollo y, si hay llave, el correo. Sin llave el correo no hace nada. */
export function enviadorDe(config: ConfigApi): EnviadorCodigos {
  const consola = enviadorConsola(config.entorno)
  const correo = enviadorResend({
    entorno: config.entorno,
    apiKey: config.correo.apiKey,
    correoPrueba: config.correo.prueba,
    desde: config.correo.desde,
  })
  return {
    async enviar(pedido) {
      await consola.enviar(pedido)
      await correo.enviar(pedido)
    },
  }
}
