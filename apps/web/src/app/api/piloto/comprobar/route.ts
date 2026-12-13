import { timingSafeEqual } from 'node:crypto'
import { crearLimitador, ipDe, puertasActivas } from '@/shared/seguridad/limite-intentos'

const limitador = crearLimitador()

function cerrada(request: Request): Response | null {
  if (!puertasActivas()) return new Response(null, { status: 404 })
  if (!limitador.permitir(ipDe(request))) return Response.json({ aceptado: false, bloqueado: true }, { status: 429 })
  return null
}

/**
 * Comprueba el código del piloto. Vive en el servidor (`FIXER_CODIGO_PILOTO`),
 * no en la página. Si no hay código configurado, nadie entra por esta puerta.
 */
export async function POST(request: Request) {
  const bloqueo = cerrada(request)
  if (bloqueo) return bloqueo
  const esperado = process.env.FIXER_CODIGO_PILOTO ?? ''
  if (!/^\d{6}$/.test(esperado)) {
    return Response.json({ aceptado: false })
  }

  let codigo = ''
  try {
    const cuerpo = (await request.json()) as { codigo?: unknown }
    codigo = typeof cuerpo.codigo === 'string' ? cuerpo.codigo : ''
  } catch {
    codigo = ''
  }

  if (codigo.length !== esperado.length) {
    return Response.json({ aceptado: false })
  }

  const aceptado = timingSafeEqual(Buffer.from(codigo), Buffer.from(esperado))
  return Response.json({ aceptado })
}
