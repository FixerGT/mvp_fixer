# Convenciones del proyecto Fixer (para personas y agentes)

## Idioma y tono
- Código, comentarios y textos en español. Los identificadores técnicos van en español cuando son del dominio (`solicitud`, `cotizacion`).
- Al usuario se le habla de **tú**. Nunca uses voseo ("pedí", "sumá").
- Usa lenguaje de negocio, no técnico. En lo que ve el cliente **no se dicen** "app", "plataforma", "programa", "sistema" ni "CRM".
  - Mejor: "Fixer", "tu teléfono", "nuestro equipo", "te avisamos".
- Nada de textos pequeños encima de los títulos (eyebrows), ni de relleno, ni de párrafos largos.

## Arquitectura
- Las reglas del negocio viven **solo** en `packages/domain`. Las pantallas no deciden si una transición es válida.
  - Usan `puede()`, `accionesDisponibles()` y `aplicar()` vía el repositorio.
- El acceso a datos pasa **solo** por `FixerRepository`.
  - En la web: `repositorio()` y `useConsulta()` de `apps/web/src/shared/lib/repositorio.ts`.
- La web se organiza por feature: `apps/web/src/features/<feature>/{components,hooks,model,content}`.
  - `src/app/**` solo compone páginas.
  - `src/shared/**` es para piezas realmente compartidas.
- Montos en centavos (`formatoQ`). Fechas y horas en hora de Guatemala (`formatoFechaHora`, `formatoFechaServicio`).

## Next.js 16
- `cacheComponents` está activo. Las rutas dinámicas (`[token]`, `[id]`) leen el parámetro en un componente cliente con `useParams()` dentro de `<Suspense>`.
- Antes de usar una API de Next, consulta `apps/web/node_modules/next/dist/docs/`.

## Diseño
- Tokens en `packages/brand/src/tokens.css`, expuestos a Tailwind: `bg-anil`, `text-ink`, `font-head`, `font-body` y `font-ui`.
- Tipografía: Gabarito en títulos, Figtree en el texto del sitio y Onest en las pantallas de producto.
- Un solo botón principal por pantalla (`Boton variante="principal"`).
- Mobile first. Accesible: teclado, foco visible, contraste AA y etiquetas.
- Respeta `prefers-reduced-motion`.

## Calidad
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` deben pasar antes de abrir un PR.
- Nada de secretos ni datos personales reales en el código, los logs o los commits.
