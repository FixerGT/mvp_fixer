import { hogarDePrueba } from '@fixer/data/contrato'
import type { Actor } from '@fixer/domain'
import { afterEach, describe, expect, it } from 'vitest'
import { almacenS3 } from '../archivos/s3'
import { jpegSinMetadatos, pngSinMetadatos, webpSinMetadatos } from '../archivos/sin-metadatos'
import { tipoReal } from '../archivos/tipo-real'
import { correrRetencion } from '../tareas/retencion'
import { apiDePrueba, URL_API, type ApiDePrueba } from './api-de-prueba'

const CODIGO = '123456'
let ahora = '2026-11-28T15:00:00.000Z'
let api: ApiDePrueba

afterEach(async () => {
  // Cada prueba abre su propia API; se cierra una sola vez.
  const abierta = api as ApiDePrueba | undefined
  api = undefined as unknown as ApiDePrueba
  await abierta?.cerrar()
})

const JPEG = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDAREAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAUGB//EABQBAQAAAAAAAAAAAAAAAAAAAAD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGfAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//Z',
  ),
  (c) => c.charCodeAt(0),
)
const texto = (s: string) => new TextEncoder().encode(s)
const contiene = (b: Uint8Array, s: string) => Buffer.from(b).includes(Buffer.from(s))

/** El mismo JPEG con un bloque EXIF (con «ubicación») justo después del inicio. */
function jpegConExif(): Uint8Array {
  const exif = texto('Exif\0\0GPS-14.6331,-90.6062')
  const largo = exif.length + 2
  return Uint8Array.from([
    ...JPEG.subarray(0, 2),
    0xff,
    0xe1,
    largo >> 8,
    largo & 0xff,
    ...exif,
    ...JPEG.subarray(2),
  ])
}

function trozoPng(tipo: string, datos: Uint8Array) {
  const b = new Uint8Array(12 + datos.length)
  new DataView(b.buffer).setUint32(0, datos.length)
  b.set(texto(tipo), 4)
  b.set(datos, 8)
  return b
}

function pngConTexto(): Uint8Array {
  return Uint8Array.from([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...trozoPng('IHDR', new Uint8Array(13)),
    ...trozoPng('tEXt', texto('Location\0Zona 10')),
    ...trozoPng('IDAT', new Uint8Array(4)),
    ...trozoPng('IEND', new Uint8Array(0)),
  ])
}

function trozoWebp(tipo: string, datos: Uint8Array) {
  const b = new Uint8Array(8 + datos.length + (datos.length % 2))
  b.set(texto(tipo), 0)
  new DataView(b.buffer).setUint32(4, datos.length, true)
  b.set(datos, 8)
  return b
}

function webpConExif(): Uint8Array {
  const vp8x = new Uint8Array(10)
  vp8x[0] = 0x08 | 0x04 | 0x10 // EXIF, XMP y alfa
  const cuerpo = Uint8Array.from([
    ...texto('WEBP'),
    ...trozoWebp('VP8X', vp8x),
    ...trozoWebp('VP8L', new Uint8Array(5)),
    ...trozoWebp('EXIF', texto('GPS-14.6331')),
  ])
  const b = new Uint8Array(8 + cuerpo.length)
  b.set(texto('RIFF'), 0)
  new DataView(b.buffer).setUint32(4, cuerpo.length, true)
  b.set(cuerpo, 8)
  return b
}

describe('tipo real y metadatos', () => {
  it('reconoce el tipo por el contenido, no por el nombre', () => {
    expect(tipoReal(JPEG)).toBe('image/jpeg')
    expect(tipoReal(pngConTexto())).toBe('image/png')
    expect(tipoReal(webpConExif())).toBe('image/webp')
    expect(tipoReal(texto('%PDF-1.7\n'))).toBe('application/pdf')
    expect(tipoReal(texto('<html>hola</html>'))).toBeNull()
  })

  it('quita EXIF, textos y ubicación sin tocar la imagen', () => {
    const jpeg = jpegSinMetadatos(jpegConExif())
    expect(contiene(jpeg, 'GPS')).toBe(false)
    expect(Buffer.from(jpeg).equals(Buffer.from(JPEG))).toBe(true)

    const png = pngSinMetadatos(pngConTexto())
    expect(contiene(png, 'Zona 10')).toBe(false)
    expect(contiene(png, 'IDAT')).toBe(true)

    const webp = webpSinMetadatos(webpConExif())
    expect(contiene(webp, 'GPS')).toBe(false)
    expect(new DataView(webp.buffer).getUint32(4, true)).toBe(webp.length - 8)
    // Banderas de EXIF y XMP apagadas; la de alfa sigue.
    expect(webp[20]).toBe(0x10)
  })
})

async function entrar(tipo: 'equipo' | 'proveedor', telefono: string) {
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo, telefono })
  const v = await n.repo.verificarCodigo({ tipo, telefono, codigo: CODIGO })
  if (!v.ok || v.valor.resultado !== 'sesion') throw new Error('no entró')
  return n
}

async function cliente(telefono = '55551234', nombre = 'Ana Morales') {
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo: 'cliente', telefono })
  const v = await n.repo.verificarCodigo({ tipo: 'cliente', telefono, codigo: CODIGO })
  if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
  const alta = await n.repo.crearCuentaCliente({
    permisoAlta: v.valor.permisoAlta,
    nombre,
    primerHogar: hogarDePrueba(),
  })
  if (!alta.ok) throw new Error(alta.error.codigo)
  const [hogar] = await n.repo.listarHogares(alta.valor.cliente.id)
  const actor: Actor = { tipo: 'cliente', id: alta.valor.cliente.id, nombre }
  return { ...n, actor, hogar: hogar! }
}

async function conSolicitud() {
  const ana = await cliente()
  const s = await ana.repo.crearSolicitud(
    {
      idempotencyKey: '0b9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d',
      hogarId: ana.hogar.id,
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    ana.actor,
  )
  if (!s.ok) throw new Error(s.error.codigo)
  return { ana, id: s.valor.id }
}

const blob = (b: Uint8Array, tipo: string) =>
  new Blob([b as Uint8Array<ArrayBuffer>], { type: tipo })

describe('subir y abrir archivos', () => {
  it('el comprobante se guarda sin metadatos y solo lo abren el cliente dueño y el equipo', async () => {
    let real = Date.parse('2026-11-28T15:00:00.000Z')
    api = await apiDePrueba({ reloj: () => ahora, codigo: CODIGO, deps: { ahoraReal: () => real } })
    const { ana, id } = await conSolicitud()
    const r = await ana.repo.subirArchivo({
      proposito: 'comprobante',
      archivo: blob(jpegConExif(), 'image/png'),
      nombre: '../../pago final.jpg',
      solicitudId: id,
    })
    if (!r.ok) throw new Error(r.error.codigo)
    // El tipo sale del contenido (aunque el navegador diga PNG) y el nombre no lleva rutas.
    expect(r.valor).toMatchObject({ tipoMime: 'image/jpeg', nombre: 'pago final.jpg' })
    expect(r.valor.tamanoBytes).toBe(JPEG.length)

    const url = await ana.repo.enlaceArchivo(r.valor.archivoId)
    expect(url).toMatch(
      /^http:\/\/api\.prueba\/v1\/archivos\/contenido\?c=comprobante%2F2026-11%2F/,
    )
    const res = await api.app.request(url!)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('image/jpeg')
    expect(res.headers.get('Cache-Control')).toMatch(/^private, max-age=\d+$/)
    const bytes = new Uint8Array(await res.arrayBuffer())
    expect(contiene(bytes, 'GPS')).toBe(false)

    const lucia = await entrar('equipo', '55550202')
    expect(await lucia.repo.enlaceArchivo(r.valor.archivoId)).toBe(url)
    const beto = await cliente('55554321', 'Beto Pérez')
    expect(await beto.repo.enlaceArchivo(r.valor.archivoId)).toBeNull()
    const rosa = await entrar('proveedor', '55550101')
    expect(await rosa.repo.enlaceArchivo(r.valor.archivoId)).toBeNull()

    // Firma alterada o enlace vencido: no se abre.
    expect((await api.app.request(url!.replace(/f=[^&]+/, 'f=otra'))).status).toBe(404)
    real += 60 * 60 * 1000
    expect((await api.app.request(url!)).status).toBe(404)
  })

  it('revisa tipo, tamaño y quién sube qué', async () => {
    api = await apiDePrueba({ reloj: () => ahora, codigo: CODIGO })
    const { ana, id } = await conSolicitud()
    const html = await ana.repo.subirArchivo({
      proposito: 'comprobante',
      archivo: blob(texto('<script>alert(1)</script>'), 'image/jpeg'),
      nombre: 'pago.jpg',
      solicitudId: id,
    })
    expect(!html.ok && html.error.codigo).toBe('DATOS_INVALIDOS')
    const pdfComoFoto = await (
      await entrar('proveedor', '55550101')
    ).repo.subirArchivo({
      proposito: 'foto_servicio',
      archivo: blob(texto('%PDF-1.7\n'), 'application/pdf'),
      nombre: 'x.pdf',
      solicitudId: id,
    })
    // Rosa no está asignada todavía: ni siquiera ve el servicio.
    expect(!pdfComoFoto.ok && pdfComoFoto.error.codigo).toBe('NO_ENCONTRADA')

    const grande = new Uint8Array(5 * 1024 * 1024 + 10)
    grande.set(JPEG.subarray(0, 3))
    const pesado = await ana.repo.subirArchivo({
      proposito: 'comprobante',
      archivo: blob(grande, 'image/jpeg'),
      nombre: 'grande.jpg',
      solicitudId: id,
    })
    expect(!pesado.ok && pesado.error.codigo).toBe('DATOS_INVALIDOS')

    const anonimo = api.navegador()
    const sinCuenta = await anonimo.repo.subirArchivo({
      proposito: 'comprobante',
      archivo: blob(JPEG, 'image/jpeg'),
      nombre: 'pago.jpg',
      solicitudId: id,
    })
    expect(!sinCuenta.ok && sinCuenta.error.codigo).toBe('SIN_SESION')
    // El CV de una postulación sí se sube sin cuenta; y solo lo abre el equipo.
    const cv = await anonimo.repo.subirArchivo({
      proposito: 'cv',
      archivo: blob(texto('%PDF-1.7\nhoja de vida'), 'application/pdf'),
      nombre: 'cv.pdf',
    })
    if (!cv.ok) throw new Error(cv.error.codigo)
    expect(await ana.repo.enlaceArchivo(cv.valor.archivoId)).toBeNull()
    expect(
      await (await entrar('equipo', '55550202')).repo.enlaceArchivo(cv.valor.archivoId),
    ).toMatch(/^http/)

    // Un formulario de otro sitio no puede subir nada (CSRF).
    const form = await ana.fetch(`${URL_API}/v1/archivos?proposito=comprobante&nombre=a.jpg`, {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data; boundary=x' },
      body: 'x',
    })
    expect(form.status).toBe(415)
  })

  it('un archivo sirve una sola vez, del mismo servicio y de quien lo subió', async () => {
    api = await apiDePrueba({ reloj: () => ahora, codigo: CODIGO })
    const { ana, id } = await conSolicitud()
    const lucia = await entrar('equipo', '55550202')
    await lucia.repo.ejecutar(
      id,
      { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Limpieza básica' },
      ana.actor,
    )
    await ana.repo.ejecutar(id, { tipo: 'aceptar_cotizacion', version: 1 }, ana.actor)
    const subido = await ana.repo.subirArchivo({
      proposito: 'comprobante',
      archivo: blob(JPEG, 'image/jpeg'),
      nombre: 'pago.jpg',
      solicitudId: id,
    })
    if (!subido.ok) throw new Error(subido.error.codigo)
    const archivo = {
      nombre: 'pago.jpg',
      tipoMime: 'image/png' as const,
      tamanoBytes: 1,
      archivoId: subido.valor.archivoId,
    }
    const pago = await ana.repo.ejecutar(id, { tipo: 'subir_comprobante', archivo }, ana.actor)
    if (!pago.ok) throw new Error(pago.error.codigo)
    // El tipo y el tamaño guardados son los reales, no los que mandó el navegador.
    expect(pago.valor.comprobantes[0]).toMatchObject({
      tipoMime: 'image/jpeg',
      tamanoBytes: JPEG.length,
    })
    await lucia.repo.ejecutar(id, { tipo: 'rechazar_comprobante', motivo: 'No se lee' }, ana.actor)
    const otraVez = await ana.repo.ejecutar(id, { tipo: 'subir_comprobante', archivo }, ana.actor)
    expect(!otraVez.ok && otraVez.error.codigo).toBe('DATOS_INVALIDOS')
  })

  it('la retención borra lo que nadie usó en 24 h y deja la constancia', async () => {
    api = await apiDePrueba({ reloj: () => ahora, codigo: CODIGO })
    const { ana, id } = await conSolicitud()
    const suelto = await ana.repo.subirArchivo({
      proposito: 'comprobante',
      archivo: blob(JPEG, 'image/jpeg'),
      nombre: 'pago.jpg',
      solicitudId: id,
    })
    if (!suelto.ok) throw new Error(suelto.error.codigo)
    expect((await correrRetencion(api.deps)).archivosBorrados).toBe(0)
    ahora = '2026-11-29T15:00:01.000Z'
    const resumen = await correrRetencion(api.deps)
    expect(resumen.archivosBorrados).toBe(1)
    expect(await ana.repo.enlaceArchivo(suelto.valor.archivoId)).toBeNull()
    ahora = '2026-11-28T15:00:00.000Z'
  })
})

describe('almacén S3 compatible', () => {
  const config = {
    tipo: 's3' as const,
    enlaceMinutos: 30,
    secreto: 'secreto-de-archivos-de-prueba-0123456789',
    bucket: 'fixer-archivos',
    region: 'auto',
    endpoint: 'https://cuenta.r2.cloudflarestorage.com',
    accessKeyId: 'AKIAPRUEBA',
    secretAccessKey: 'clave-de-prueba',
    pathStyle: true,
  }

  it('guarda con el tipo y firma enlaces que vencen (sin salir a la red)', async () => {
    const enviados: { input: Record<string, unknown> }[] = []
    const almacen = almacenS3(config, {
      send: async (c: unknown) => {
        enviados.push(c as { input: Record<string, unknown> })
        return {} as never
      },
    })
    await almacen.guardar('comprobante/2026-11/x.jpg', JPEG, 'image/jpeg')
    expect(enviados[0]?.input).toMatchObject({
      Bucket: 'fixer-archivos',
      Key: 'comprobante/2026-11/x.jpg',
      ContentType: 'image/jpeg',
    })
    const firmado = almacenS3(config)
    const url = await firmado.enlace('comprobante/2026-11/x.jpg', {
      expiraEn: Date.now() + 30 * 60_000,
      tipoMime: 'image/jpeg',
      nombre: 'pago.jpg',
      base: URL_API,
    })
    expect(url).toMatch(
      /^https:\/\/cuenta\.r2\.cloudflarestorage\.com\/fixer-archivos\/comprobante\/2026-11\/x\.jpg\?/,
    )
    expect(url).toContain('X-Amz-Signature=')
    expect(url).toContain('X-Amz-Expires=1800')
  })
})
