import { generarLlmsFullTxt } from '@fixer/domain'
import { SITIO_URL } from '@/shared/seo/sitio'

export function GET() {
  return new Response(generarLlmsFullTxt(SITIO_URL), { headers: { 'content-type': 'text/plain; charset=utf-8' } })
}
