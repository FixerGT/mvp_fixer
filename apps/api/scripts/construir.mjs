// Empaqueta la API para Node (VPS o cualquier servicio Node): `dist/servidor.js` y `dist/db.js`.
// Los paquetes del monorepo (@fixer/*) van dentro porque son TypeScript; el resto de dependencias
// se instalan como siempre (pnpm) y no se empaquetan. Las migraciones se leen de `apps/api/drizzle`.
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const externas = Object.keys(pkg.dependencies).filter((d) => !d.startsWith('@fixer/'))

await build({
  entryPoints: { servidor: 'src/servidor.ts', db: 'src/db/cli.ts' },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external: externas,
  logLevel: 'warning',
})
console.info('[api] dist/servidor.js y dist/db.js listos')
