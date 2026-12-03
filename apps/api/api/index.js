// Función de Vercel: toda la API pasa por aquí (ver `vercel.json`). El código vive en
// `src/vercel.ts` y se empaqueta con `pnpm build` en `dist/vercel.js`.
export { GET, POST, PUT, OPTIONS } from '../dist/vercel.js'
