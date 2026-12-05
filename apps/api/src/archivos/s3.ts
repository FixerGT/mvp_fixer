import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import type { ConfigArchivos } from '../config'
import type { Almacen } from './almacen'

type ConfigS3 = Extract<ConfigArchivos, { tipo: 's3' }>

/**
 * Almacenamiento compatible con S3: Cloudflare R2, Supabase Storage (S3), MinIO o AWS S3.
 * El bucket es privado; los archivos se abren con URLs prefirmadas que vencen.
 *
 *  - R2: `FIXER_S3_ENDPOINT=https://<cuenta>.r2.cloudflarestorage.com`, región `auto`.
 *  - Supabase: `FIXER_S3_ENDPOINT=https://<proyecto>.supabase.co/storage/v1/s3` y su región.
 *  - AWS: sin endpoint, con la región del bucket.
 */
export function almacenS3(config: ConfigS3, cliente?: Pick<S3Client, 'send'>): Almacen {
  const s3 =
    cliente ??
    new S3Client({
      region: config.region,
      ...(config.endpoint ? { endpoint: config.endpoint } : {}),
      forcePathStyle: config.pathStyle,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    })
  return {
    tipo: 's3',
    async guardar(clave, datos, tipoMime) {
      await s3.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: clave,
          Body: datos,
          ContentType: tipoMime,
          CacheControl: 'private, max-age=0, no-store',
        }),
      )
    },
    async leer(clave) {
      try {
        const r = await s3.send(new GetObjectCommand({ Bucket: config.bucket, Key: clave }))
        return r.Body ? await r.Body.transformToByteArray() : null
      } catch {
        return null
      }
    },
    async borrar(clave) {
      await s3.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: clave }))
    },
    async enlace(clave, op) {
      // La firma empieza en una hora redonda (ver `expiraEn`) para que el mismo archivo tenga el
      // mismo enlace un rato y el navegador no lo vuelva a bajar en cada lectura.
      const desde = op.expiraEn - config.enlaceMinutos * 60_000
      const segundos = Math.max(60, Math.round((op.expiraEn - desde) / 1000))
      return getSignedUrl(
        s3 as S3Client,
        new GetObjectCommand({
          Bucket: config.bucket,
          Key: clave,
          ResponseContentType: op.tipoMime,
          ResponseContentDisposition: `inline; filename="${op.nombre.replace(/[^\w.-]/g, '_')}"`,
        }),
        { expiresIn: segundos, signingDate: new Date(desde) },
      )
    },
  }
}
