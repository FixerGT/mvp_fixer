import { defineConfig } from 'drizzle-kit'

// Solo para generar migraciones (`pnpm --filter @fixer/api db:generar`). No se conecta a ninguna base:
// las migraciones se aplican al arrancar o con `db:migrar`, en PGlite o en Postgres.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/esquema.ts',
  out: './drizzle',
})
