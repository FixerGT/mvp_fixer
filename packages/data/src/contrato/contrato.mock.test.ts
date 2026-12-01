import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { almacenEnMemoria } from '../mock/almacen'
import { MockRepository } from '../mock/mock-repository'
import { crearSemilla } from '../mock/semilla'
import { pruebasDeContrato } from './escenarios'

// El mismo escenario corre contra HttpRepository en apps/api/src/pruebas/contrato.http.test.ts.
pruebasDeContrato(
  'MockRepository',
  {
    async crear({ reloj, codigoAcceso }) {
      const r = new MockRepository({
        almacen: almacenEnMemoria(),
        semilla: () => crearSemilla(),
        reloj,
        generarCodigoAcceso: () => codigoAcceso,
      })
      return { navegador: () => r, cerrar: async () => {} }
    },
  },
  { describe, it, expect: expect as never, beforeEach, afterEach },
)
