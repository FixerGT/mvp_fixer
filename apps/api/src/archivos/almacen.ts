import { createHmac, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import type { ConfigArchivos } from '../config'

/**
 * Dónde viven fotos, comprobantes y documentos. En la base solo queda la clave; el contenido está
 * aquí. Tres adaptadores con la misma interfaz:
 *  - `disco`: carpeta local (desarrollo o un VPS con disco). La API entrega el archivo con un
 *    enlace firmado que vence (`/v1/archivos/contenido`).
 *  - `s3`: cualquier almacenamiento compatible con S3 (Cloudflare R2, Supabase Storage, AWS).
 *    El enlace que vence lo firma el mismo proveedor (URL prefirmada).
 *  - `memoria`: solo pruebas.
 */
export interface Almacen {
  readonly tipo: ConfigArchivos['tipo']
  guardar(clave: string, datos: Uint8Array, tipoMime: string): Promise<void>
  /** El contenido (disco y memoria; en S3 lo entrega el proveedor). null si no existe. */
  leer(clave: string): Promise<Uint8Array | null>
  borrar(clave: string): Promise<void>
  /** Enlace que vence en `expiraEn` (ms desde 1970). `base`: URL pública de la API. */
  enlace(
    clave: string,
    op: { expiraEn: number; tipoMime: string; nombre: string; base: string },
  ): Promise<string>
}

/** Claves que arma la API: `<propósito>/<AAAA-MM>/<uuid>.<ext>`. Nada del usuario. */
const CLAVE_RE = /^[a-z_]+\/\d{4}-\d{2}\/[0-9a-f-]{36}\.[a-z]{3,4}$/

export function claveValida(clave: string): boolean {
  return CLAVE_RE.test(clave)
}

// ---------- enlaces firmados (disco y memoria) ----------

function firmar(secreto: string, clave: string, exp: number): string {
  return createHmac('sha256', secreto).update(`${clave}:${exp}`).digest('base64url')
}

export function enlaceFirmado(secreto: string, base: string, clave: string, expiraEn: number) {
  const exp = Math.floor(expiraEn / 1000)
  const p = new URLSearchParams({ c: clave, exp: String(exp), f: firmar(secreto, clave, exp) })
  return `${base}/v1/archivos/contenido?${p}`
}

/** ¿La firma es buena y no venció? `ahora` en ms. */
export function firmaVigente(
  secreto: string,
  q: { c?: string; exp?: string; f?: string },
  ahora: number,
): string | null {
  const { c, exp, f } = q
  if (!c || !exp || !f || !claveValida(c) || !/^\d{1,12}$/.test(exp)) return null
  if (Number(exp) * 1000 < ahora) return null
  const esperada = Buffer.from(firmar(secreto, c, Number(exp)))
  const recibida = Buffer.from(f)
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null
  return c
}

// ---------- adaptadores ----------

export function almacenEnMemoria(secreto: string): Almacen {
  const datos = new Map<string, Uint8Array>()
  return {
    tipo: 'memoria',
    async guardar(clave, b) {
      datos.set(clave, b)
    },
    async leer(clave) {
      return datos.get(clave) ?? null
    },
    async borrar(clave) {
      datos.delete(clave)
    },
    async enlace(clave, op) {
      return enlaceFirmado(secreto, op.base, clave, op.expiraEn)
    },
  }
}

export function almacenEnDisco(dir: string, secreto: string): Almacen {
  const raiz = resolve(dir)
  const ruta = (clave: string) => {
    if (!claveValida(clave)) throw new Error('clave inválida')
    const r = resolve(join(raiz, clave))
    if (!r.startsWith(raiz + sep)) throw new Error('clave fuera de la carpeta')
    return r
  }
  return {
    tipo: 'disco',
    async guardar(clave, b) {
      const r = ruta(clave)
      await mkdir(dirname(r), { recursive: true })
      await writeFile(r, b, { mode: 0o600 })
    },
    async leer(clave) {
      try {
        return new Uint8Array(await readFile(ruta(clave)))
      } catch {
        return null
      }
    },
    async borrar(clave) {
      await rm(ruta(clave), { force: true })
    },
    async enlace(clave, op) {
      return enlaceFirmado(secreto, op.base, clave, op.expiraEn)
    },
  }
}

/** Arma el almacén según la configuración. S3 se carga solo si se usa. */
export async function crearAlmacen(config: ConfigArchivos): Promise<Almacen> {
  if (config.tipo === 'memoria') return almacenEnMemoria(config.secreto)
  if (config.tipo === 'disco') return almacenEnDisco(config.dir, config.secreto)
  const { almacenS3 } = await import('./s3')
  return almacenS3(config)
}
