import { pruebasDeContrato } from '@fixer/data/contrato'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { apiDePrueba } from './api-de-prueba'

// El mismo escenario corre contra MockRepository en packages/data/src/contrato/contrato.mock.test.ts.
pruebasDeContrato(
  'HttpRepository + API (PGlite en memoria)',
  {
    async crear({ reloj, codigoAcceso }) {
      const api = await apiDePrueba({ reloj, codigo: codigoAcceso })
      return { navegador: () => api.navegador().repo, cerrar: () => api.cerrar() }
    },
  },
  { describe, it, expect: expect as never, beforeEach, afterEach },
)
