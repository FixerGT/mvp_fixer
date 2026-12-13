import type { MetadataRoute } from 'next'
import { SITIO_URL } from '@/shared/seo/sitio'

const PRIVADAS = ['/panel', '/proveedor', '/mi-hogar', '/solicitar', '/s/', '/api/', '/demo', '/abrir', '/sin-conexion', '/equipo', '/trabaja/estado']
const ASISTENTES = ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'Google-Extended']

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVADAS },
      // Los asistentes pueden leer lo público para conocer Fixer; lo privado sigue cerrado.
      { userAgent: ASISTENTES, allow: ['/', '/llms.txt', '/llms-full.txt'], disallow: PRIVADAS },
    ],
    sitemap: `${SITIO_URL}/sitemap.xml`,
    host: SITIO_URL,
  }
}
