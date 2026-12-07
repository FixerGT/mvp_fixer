import { COOKIE_DEMO, codigoDemoValido, cookieDemoValida, firmaDemo } from '@/features/demo/model/puerta'

/**
 * Código de la demo de grabación (`FIXER_CODIGO_DEMO`). No se muestra en la página
 * y no es el código con el que entra quien prueba las puertas.
 */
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
  return Response.json({ abierta: cookieDemoValida(leerCookie(request), esperado()) })
}

export async function POST(request: Request) {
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
