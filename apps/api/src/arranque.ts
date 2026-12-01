import { randomUUID } from 'node:crypto'
import { FIXO_CONFIG } from '@fixer/domain'
import { enviadorConsola } from './acceso/enviador'
import { codigoAleatorio } from './acceso/secretos'
import { crearApp } from './app'
import type { ConfigApi } from './config'
import { conectar, type Conexion } from './db/conexion'
import { sembrar } from './db/semilla'
import type { Dependencias } from './servicios/base'

/** Arma la API con la base lista (migrada y, si corresponde, con semilla). */
export async function prepararApi(
  config: ConfigApi,
  cambios: Partial<Omit<Dependencias, 'config' | 'conexion'>> & { conexion?: Conexion } = {},
) {
  const conexion = cambios.conexion ?? conectar(config)
  if (config.migrarAlArrancar) await conexion.migrar()
  if (config.semillaAlArrancar) await sembrar(conexion.db)
  const deps: Dependencias = {
    conexion,
    config,
    fixo: FIXO_CONFIG,
    reloj: () => new Date().toISOString(),
    generarId: () => randomUUID(),
    generarCodigo: () => codigoAleatorio(),
    enviador: enviadorConsola(config.entorno),
    registro: (linea) => console.info(linea),
    ...cambios,
  }
  return { app: crearApp(deps), deps }
}
