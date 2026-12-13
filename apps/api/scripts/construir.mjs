// Empaqueta la API: `dist/servidor.js` (servicio Node: VPS o contenedor), `dist/vercel.js`
// (funciones de Vercel), `dist/db.js` (migraciones y semilla), `dist/tareas.js` (retención) y `dist/trabajador.js`
// (cola de avisos y tareas programadas).
// Los paquetes del monorepo (@fixer/*) van dentro porque son TypeScript; el resto de dependencias
// se instalan como siempre (pnpm) y no se empaquetan. Las migraciones se leen de `apps/api/drizzle`.
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const externas = Object.keys(pkg.dependencies).filter((d) => !d.startsWith('@fixer/'))

await build({
  entryPoints: {
    servidor: 'src/servidor.ts',
    vercel: 'src/vercel.ts',
    db: 'src/db/cli.ts',
    tareas: 'src/tareas/cli.ts',
    trabajador: 'src/trabajador.ts',
  },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external: externas,
  logLevel: 'warning',
})
console.info('[api] dist/servidor.js, dist/vercel.js, dist/db.js, dist/tareas.js y dist/trabajador.js listos')
