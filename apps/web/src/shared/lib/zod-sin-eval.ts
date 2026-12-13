import { z } from 'zod'

/**
 * Zod prueba si puede compilar validadores con `Function(...)`. Con nuestra política de contenido
 * (sin `unsafe-eval`) esa prueba queda bloqueada y el navegador la anota como problema. Se apaga:
 * los validadores corren igual, sin compilarse.
 */
z.config({ jitless: true })
