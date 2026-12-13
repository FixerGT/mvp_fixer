import { generarLlmsFullTxt } from '@fixer/domain'
import { SITIO_URL } from '@/shared/seo/sitio'

export const dynamic = 'force-static'

export function GET() {
  return new Response(generarLlmsFullTxt(SITIO_URL), { headers: { 'content-type': 'text/plain; charset=utf-8' } })
}
