import { crearLimitador, ipDe, puertasActivas } from '@/shared/seguridad/limite-intentos'
import { COOKIE_DEMO, codigoDemoValido, cookieDemoValida, firmaDemo } from '@/features/demo/model/puerta'

/**
 * Código de la demo de grabación (`FIXER_CODIGO_DEMO`). No se muestra en la página
 * y no es el código con el que entra quien prueba las puertas.
 */
const limitador = crearLimitador()

function cerrada(request: Request): Response | null {
  if (!puertasActivas()) return new Response(null, { status: 404 })
  if (!limitador.permitir(ipDe(request))) return Response.json({ aceptado: false, bloqueado: true }, { status: 429 })
  return null
}

function esperado(): string {
  return process.env.FIXER_CODIGO_DEMO ?? ''
}

function leerCookie(request: Request): string | undefined {
  const raw = request.headers.get('cookie') ?? ''
  for (const parte of raw.split(';')) {
    const [nombre, ...resto] = parte.trim().split('=')
    if (nombre === COOKIE_DEMO) return decodeURIComponent(resto.join('='))
  }
  return undefined
}

export async function GET(request: Request) {
  if (!puertasActivas()) return new Response(null, { status: 404 })
  return Response.json({ abierta: cookieDemoValida(leerCookie(request), esperado()) })
}

export async function POST(request: Request) {
  const bloqueo = cerrada(request)
  if (bloqueo) return bloqueo
  const secreto = esperado()
  let codigo = ''
  try {
    const cuerpo = (await request.json()) as { codigo?: unknown }
    codigo = typeof cuerpo.codigo === 'string' ? cuerpo.codigo : ''
  } catch {
    codigo = ''
  }
  if (!codigoDemoValido(codigo, secreto)) {
    return Response.json({ aceptado: false })
  }
  const seguro = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return new Response(JSON.stringify({ aceptado: true }), {
    headers: {
      'content-type': 'application/json',
      'set-cookie': `${COOKIE_DEMO}=${firmaDemo(secreto)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${8 * 60 * 60}${seguro}`,
    },
  })
}
