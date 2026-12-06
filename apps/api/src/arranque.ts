import { randomUUID } from 'node:crypto'
import { FIXO_CONFIG, type FixoConfig } from '@fixer/domain'
import { enviadorDe } from './acceso/enviador'
import { codigoAleatorio } from './acceso/secretos'
import { crearApp } from './app'
import { crearAlmacen } from './archivos/almacen'
import type { ConfigApi } from './config'
import { conectar, type Conexion } from './db/conexion'
import { sembrar } from './db/semilla'
import { difusorEnMemoria } from './eventos/difusor'
import { relojConPruebas } from './reloj'
import { notificadorBandeja } from './servicios/avisos'
import type { Dependencias } from './servicios/base'

/** La configuración del negocio con la retención que venga del entorno. */
export function fixoDe(config: ConfigApi): FixoConfig {
  const r = config.retencion
  return {
    ...FIXO_CONFIG,
    retencionFotosDias: r.fotosDias ?? FIXO_CONFIG.retencionFotosDias,
    retencionDpiDias: r.dpiDias ?? FIXO_CONFIG.retencionDpiDias,
    chat: { ...FIXO_CONFIG.chat, retencionDias: r.chatDias ?? FIXO_CONFIG.chat.retencionDias },
  }
}

type Cambios = Partial<Omit<Dependencias, 'config' | 'conexion'>> & { conexion?: Conexion }

/** Las dependencias de la API (sin migrar ni sembrar). Sirve también para tareas programadas. */
export async function crearDependencias(
  config: ConfigApi,
  cambios: Cambios = {},
): Promise<Dependencias> {
  const conexion = cambios.conexion ?? conectar(config)
  const reloj = cambios.reloj ?? (() => new Date().toISOString())
  return {
    conexion,
    config,
    fixo: fixoDe(config),
    ahoraReal: () => Date.now(),
    generarId: () => randomUUID(),
    generarCodigo: () => codigoAleatorio(),
    enviador: enviadorDe(config),
    almacen: cambios.almacen ?? (await crearAlmacen(config.archivos)),
    notificador: notificadorBandeja(),
    difusor: difusorEnMemoria(),
    registro: (linea) => console.info(linea),
    ...cambios,
    // En modo de pruebas, la hora puede venir de la petición (`X-Fixer-Reloj`).
    reloj: config.modoPruebas ? relojConPruebas(reloj) : reloj,
  }
}

/** Arma la API con la base lista (migrada y, si corresponde, con semilla). */
export async function prepararApi(config: ConfigApi, cambios: Cambios = {}) {
  const deps = await crearDependencias(config, cambios)
  if (config.migrarAlArrancar) await deps.conexion.migrar()
  if (config.semillaAlArrancar) await sembrar(deps.conexion.db, { adminTelefono: config.adminTelefono })
  return { app: crearApp(deps), deps }
}
