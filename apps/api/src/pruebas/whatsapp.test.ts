import { extraerFrase } from '@fixer/domain'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { codigoDelPaso, pasoDe } from '../acceso/totp'
import { avisos, waContactos, waEntrantes } from '../db/esquema'
import { procesarEntrantes } from '../servicios/whatsapp'
import { metaFalso, firmaDe, webhookDeEstado, webhookDeTexto } from '../whatsapp/meta-falso'
import { crearClienteMeta } from '../whatsapp/cliente-meta'
import { apiDePrueba, URL_API, type ApiDePrueba } from './api-de-prueba'

interface RespuestaConsulta {
  ok: boolean
  valor: { estado?: string; acceso?: { resultado: string; telefono?: string } }
  error: { campos: Record<string, string> }
}

const SECRETO = 'secreto-de-la-app-0123456789'
const TOKEN = 'token-de-verificacion-0123456789'
const NUMERO_OFICIAL = '50230003380'
const META = { appSecret: SECRETO, verifyToken: TOKEN, accessToken: 'tok', phoneNumberId: '123', graphVersion: 'v99.0', numeroOficial: NUMERO_OFICIAL }

let ahoraMs = Date.parse('2026-11-28T15:00:00.000Z')
let api: ApiDePrueba
let meta: ReturnType<typeof metaFalso>

beforeEach(async () => {
  ahoraMs = Date.parse('2026-11-28T15:00:00.000Z')
  meta = metaFalso()
  api = await apiDePrueba({
    reloj: () => new Date(ahoraMs).toISOString(),
    config: { whatsapp: META },
    deps: { ahoraReal: () => ahoraMs, whatsapp: crearClienteMeta(META, meta.fetch) },
  })
})
afterEach(async () => {
  await api.cerrar()
})

const post = (ruta: string, cuerpo: string, cabeceras: Record<string, string> = {}, n = api.navegador()) =>
  n.fetch(`${URL_API}${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', ...cabeceras }, body: cuerpo })

const webhook = (cuerpo: string, firmar = true) => post('/v1/whatsapp/webhook', cuerpo, firmar ? firmaDe(cuerpo, SECRETO) : {})

describe('webhook de Meta', () => {
  it('verificación: responde el reto solo con el token correcto', async () => {
    const n = api.navegador()
    const ok = await n.fetch(`${URL_API}/v1/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=${TOKEN}&hub.challenge=12345`)
    expect(ok.status).toBe(200)
    expect(await ok.text()).toBe('12345')
    const mal = await n.fetch(`${URL_API}/v1/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=otro&hub.challenge=12345`)
    expect(mal.status).toBe(403)
  })

  it('apagado (sin configuración) responde 404', async () => {
    const otra = await apiDePrueba({})
    const r = await otra.navegador().fetch(`${URL_API}/v1/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1`)
    expect(r.status).toBe(404)
    await otra.cerrar()
  })

  it('sin firma o con firma falsa: 401 y no se guarda nada', async () => {
    const cuerpo = webhookDeTexto({ wamid: 'w1', de: '50255551234', texto: 'hola' })
    expect((await webhook(cuerpo, false)).status).toBe(401)
    expect((await post('/v1/whatsapp/webhook', cuerpo, { 'X-Hub-Signature-256': 'sha256=' + '0'.repeat(64) })).status).toBe(401)
    // Firmado con otro secreto
    expect((await post('/v1/whatsapp/webhook', cuerpo, firmaDe(cuerpo, 'otro-secreto-0123456789'))).status).toBe(401)
    expect(await api.deps.conexion.db.select().from(waEntrantes)).toHaveLength(0)
  })

  it('la firma se mide sobre el cuerpo tal como llegó: un cambio mínimo la rompe', async () => {
    const cuerpo = webhookDeTexto({ wamid: 'w1', de: '50255551234', texto: 'hola' })
    const firma = firmaDe(cuerpo, SECRETO)
    expect((await post('/v1/whatsapp/webhook', cuerpo + ' ', firma)).status).toBe(401)
  })

  it('guarda el mensaje, abre la ventana de 24 h y descarta la entrega repetida', async () => {
    const cuerpo = webhookDeTexto({ wamid: 'w1', de: '50255551234', texto: 'hola', nombre: 'Ana' })
    expect((await webhook(cuerpo)).status).toBe(200)
    expect(await api.deps.conexion.db.select().from(waEntrantes)).toHaveLength(1)
    const [c] = await api.deps.conexion.db.select().from(waContactos)
    expect(c!.ultimoEntranteEn).toBe(new Date(ahoraMs).toISOString())

    // Meta repite la entrega una hora después: no se duplica ni extiende la ventana.
    ahoraMs += 3_600_000
    expect((await webhook(cuerpo)).status).toBe(200)
    expect(await api.deps.conexion.db.select().from(waEntrantes)).toHaveLength(1)
    const [c2] = await api.deps.conexion.db.select().from(waContactos)
    expect(c2!.ultimoEntranteEn).toBe('2026-11-28T15:00:00.000Z')
  })

  it('un cuerpo firmado pero sin forma no rompe nada', async () => {
    const r = await webhook('esto no es json')
    expect(r.status).toBe(200)
  })

  it('los estados de entrega actualizan el aviso (y uno fallido lo marca como fallo)', async () => {
    const db = api.deps.conexion.db
    await db.insert(avisos).values({
      id: 'a1', creadoEn: '2026-11-28T15:00:00.000Z', tipo: 'en_camino', canal: 'whatsapp', estado: 'enviado',
      destinoTipo: 'telefono', telefonoOculto: '••••••34', texto: 't', wamid: 'wamid.X',
    })
    await webhook(webhookDeEstado({ wamid: 'wamid.X', estado: 'delivered' }))
    expect((await db.select().from(avisos).where(eq(avisos.id, 'a1')))[0]!.estadoEntrega).toBe('delivered')
    await webhook(webhookDeEstado({ wamid: 'wamid.X', estado: 'failed' }))
    const [a] = await db.select().from(avisos).where(eq(avisos.id, 'a1'))
    expect(a).toMatchObject({ estadoEntrega: 'failed', estado: 'fallo' })
  })
})

describe('entrar con WhatsApp', () => {
  async function pedir(telefono = '55551234', tipo = 'cliente') {
    const r = await post('/v1/acceso/whatsapp', JSON.stringify({ tipo, telefono }))
    const j = (await r.json()) as { ok: boolean; valor: { retoId: string; reclamo: string; enlace: string }; error?: { codigo: string } }
    return { r, j }
  }
  const fraseDe = (enlace: string) => extraerFrase(decodeURIComponent(enlace.split('text=')[1]!))!
  const consultar = (n: ReturnType<ApiDePrueba['navegador']>, retoId: string, reclamo: string, totp?: string) =>
    post('/v1/acceso/whatsapp/consultar', JSON.stringify({ retoId, reclamo, ...(totp ? { totp } : {}) }), {}, n).then(async (r) => ({ r, j: (await r.json()) as RespuestaConsulta }))
  async function escribir(de: string, texto: string, wamid = `w${Math.random()}`) {
    await webhook(webhookDeTexto({ wamid, de, texto }))
    await procesarEntrantes(api.deps)
  }

  it('devuelve un enlace de wa.me al número oficial, con la frase ya escrita', async () => {
    const { j } = await pedir()
    expect(j.ok).toBe(true)
    expect(j.valor.enlace).toMatch(new RegExp(`^https://wa\\.me/${NUMERO_OFICIAL}\\?text=`))
    expect(fraseDe(j.valor.enlace)).toMatch(/^FX-[A-Z2-9]{6}$/)
  })

  it('sin WhatsApp configurado no está disponible', async () => {
    const otra = await apiDePrueba({})
    const r = await otra.navegador().fetch(`${URL_API}/v1/acceso/whatsapp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tipo: 'cliente', telefono: '55551234' }) })
    expect(r.status).toBe(501)
    await otra.cerrar()
  })

  it('mientras no escriba, sigue pendiente', async () => {
    const n = api.navegador()
    const { j } = await pedir()
    const c = await consultar(n, j.valor.retoId, j.valor.reclamo)
    expect(c.j.valor).toEqual({ estado: 'pendiente' })
  })

  it('cliente nuevo: al escribir desde su número recibe el permiso de alta', async () => {
    const n = api.navegador()
    const { j } = await pedir('55559999')
    await escribir('50255559999', `Mi código Fixer es ${fraseDe(j.valor.enlace)}`)
    const c = await consultar(n, j.valor.retoId, j.valor.reclamo)
    expect(c.j.valor.estado).toBe('listo')
    expect(c.j.valor.acceso).toMatchObject({ resultado: 'alta', telefono: '55559999' })
  })

  it('personal con cuenta: abre sesión con la cookie de siempre, una sola vez', async () => {
    const n = api.navegador()
    const { j } = await pedir('55550101', 'proveedor') // Rosa, de la semilla
    await escribir('50255550101', fraseDe(j.valor.enlace))
    const c = await consultar(n, j.valor.retoId, j.valor.reclamo)
    expect(c.j.valor.estado).toBe('listo')
    expect(c.j.valor.acceso?.resultado).toBe('sesion')
    expect(n.cookies.size).toBe(1)
    const sesion = await n.fetch(`${URL_API}/v1/acceso/sesion`)
    expect(sesion.status).toBe(200)
    // Segunda consulta: ya se entregó.
    expect((await consultar(api.navegador(), j.valor.retoId, j.valor.reclamo)).j.valor).toEqual({ estado: 'vencido' })
  })

  it('la frase escrita desde OTRO número no entra', async () => {
    const n = api.navegador()
    const { j } = await pedir('55550101', 'proveedor')
    await escribir('50244449999', fraseDe(j.valor.enlace))
    const c = await consultar(n, j.valor.retoId, j.valor.reclamo)
    expect(c.j.valor).toEqual({ estado: 'pendiente' })
    expect(n.cookies.size).toBe(0)
    expect(api.registro.some((l) => l.includes('número distinto'))).toBe(true)
  })

  it('quien no pidió el reto (reclamo equivocado) no recoge la sesión', async () => {
    const { j } = await pedir('55550101', 'proveedor')
    await escribir('50255550101', fraseDe(j.valor.enlace))
    const intruso = api.navegador()
    const c = await consultar(intruso, j.valor.retoId, 'reclamo-ajeno')
    expect(c.j.valor).toEqual({ estado: 'vencido' })
    expect(intruso.cookies.size).toBe(0)
    // El dueño sí lo recoge.
    expect((await consultar(api.navegador(), j.valor.retoId, j.valor.reclamo)).j.valor.estado).toBe('listo')
  })

  it('vence a los 10 minutos', async () => {
    const { j } = await pedir('55550101', 'proveedor')
    ahoraMs += 11 * 60_000
    await escribir('50255550101', fraseDe(j.valor.enlace))
    const c = await consultar(api.navegador(), j.valor.retoId, j.valor.reclamo)
    expect(c.j.valor).toEqual({ estado: 'vencido' })
    // Y se le avisa por WhatsApp.
    expect(meta.enviados().some((e) => JSON.stringify(e.cuerpo).includes('venció'))).toBe(true)
  })

  it('máximo 5 retos por hora y teléfono', async () => {
    for (let i = 0; i < 5; i++) expect((await pedir('55550101', 'proveedor')).j.ok).toBe(true)
    const sexto = await pedir('55550101', 'proveedor')
    expect(sexto.j.ok).toBe(false)
    expect(sexto.r.status).toBe(429)
  })

  it('un mensaje cualquiera no abre ningún reto', async () => {
    const n = api.navegador()
    const { j } = await pedir('55550101', 'proveedor')
    await escribir('50255550101', 'hola, quisiera cotizar')
    expect((await consultar(n, j.valor.retoId, j.valor.reclamo)).j.valor).toEqual({ estado: 'pendiente' })
  })

  it('equipo con segundo paso activo: pide el código de la app aunque la frase sea correcta', async () => {
    // Activa el segundo paso de Andrea (admin de la semilla).
    const admin = api.navegador()
    await admin.repo.solicitarCodigo({ tipo: 'equipo', telefono: '55550201' })
    const codigoAdmin = api.enviados.at(-1)!.codigo
    await post('/v1/acceso/verificar', JSON.stringify({ tipo: 'equipo', telefono: '55550201', codigo: codigoAdmin }), {}, admin)
    const ini = (await (await post('/v1/cuenta/totp/iniciar', '{}', {}, admin)).json()) as { valor: { secreto: string } }
    await post('/v1/cuenta/totp/confirmar', JSON.stringify({ codigo: codigoDelPaso(ini.valor.secreto, pasoDe(ahoraMs)) }), {}, admin)

    ahoraMs += 61_000
    const n = api.navegador()
    const { j } = await pedir('55550201', 'equipo')
    await escribir('50255550201', fraseDe(j.valor.enlace))
    const sin = await consultar(n, j.valor.retoId, j.valor.reclamo)
    expect(sin.j.ok).toBe(false)
    expect(sin.j.error.campos.totp).toBeTruthy()
    expect(n.cookies.size).toBe(0)
    ahoraMs += 31_000
    const con = await consultar(n, j.valor.retoId, j.valor.reclamo, codigoDelPaso(ini.valor.secreto, pasoDe(ahoraMs)))
    expect(con.j.valor.estado).toBe('listo')
  })
})
