import { timingSafeEqual } from 'node:crypto'

/**
 * Comprueba el código del piloto. Vive en el servidor (`FIXER_CODIGO_PILOTO`),
 * no en la página. Si no hay código configurado, nadie entra por esta puerta.
 */
export async function POST(request: Request) {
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
