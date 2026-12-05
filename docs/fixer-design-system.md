# Sistema de diseño Fixer (resumen para skill)

Fuente de verdad: `packages/brand/src/tokens.css` + `tokens.ts`, `apps/web/src/app/globals.css`, `shared/ui/*`, `features/panel-shell/components/ui.tsx`, `AGENTS.md`. Nota: la app usa **añil + sol + coral** (no navy/teal); el sitio WordPress viejo de fixer.gt no es la referencia visual.

## Color (hex)
| Token | Hex | Uso |
|---|---|---|
| anil | #3b33e6 | Marca, botón principal, links, foco, logo |
| anil-d | #17155e | Sombra "clic" del botón, fondos oscuros de marca |
| anil-l | #e6e5ff | Hover suave, chips, fondos de selección |
| cielo | #eef1ff | Fondos de sección suaves |
| sol | #ffb81c | Acento cálido, botón `sol`, ::selection, destellos del logo |
| sol-l / sol-d | #fff0c7 / #6b4800 | Avisos, chip "pendiente" / sombra del botón sol |
| coral | #ff5a47 | Destello principal del logo, alertas, guantes de Don Neto |
| coral-l / coral-d | #ffe3df / #9e2416 | Fondo de error / texto de error y peligro |
| ok / ok-l | #0f7b4b / #ddf5e9 | Éxito, "cerrada", verificado |
| bg | #f8f8ff | Fondo de página |
| ink | #14123f | Texto principal |
| mut | #4a4970 | Texto secundario, etiquetas |
| line | #dcdbf0 | Bordes de tarjetas y campos |
| soft | #f3f2ff | Fondos neutros, chip "cancelada" |
| tinta ilustraciones | #1B1846 | Contorno de ilustraciones SVG |
Tailwind: `bg-anil`, `text-ink`, `border-line`, etc. (expuestos con `@theme inline`). Contraste AA siempre.

## Tipografía
- **Gabarito** (`font-head`): títulos h1-h3, peso 800, tracking -0.025em, line-height 1.05, `text-wrap: balance`.
- **Figtree** (`font-body`): texto del sitio público, line-height 1.55.
- **Onest** (`font-ui`): pantallas de producto (panel, cliente). Panel: títulos 20px semibold, texto 13.5px, etiquetas 12.5px semibold `text-mut`, chips 12px.
- Cargadas con next/font (`--font-gabarito`, `--font-figtree`, `--font-onest`).

## Forma, espacio, sombra, movimiento
- Radios: 8px (`rounded-control`: campos, botones del panel), 16px (`rounded-card`: tarjetas, diálogos), 999px (botones públicos, chips).
- Espaciado (escala 4-base): 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Generoso: secciones públicas 64-128, tarjetas p-4/p-6, gap 12-24.
- Sombra: `--float` 0 24px 48px -16px rgb(23 21 94/.28) para elementos flotantes; tarjetas planas con borde `line`.
- Movimiento: easing `--ease-clic` cubic-bezier(.34,1.56,.64,1) (rebote del clic) y `--ease-out` cubic-bezier(.16,1,.3,1). GSAP diferido solo en landing. Siempre respetar `prefers-reduced-motion`.
- Presupuesto: JS inicial ≤ 200 KB gz, LCP ≤ 2.5 s en 4G, sin three.js (3D ligero en CSS/SVG).

## Componentes
- **Boton** (público): `principal` añil con sombra inferior anil-d que se "hunde" al presionar, `sol`, `secundario` (borde 2px añil), `fantasma`, `peligro`. Alto mínimo 52px, pill. **Un solo principal por pantalla.**
- **BotonPanel** (producto): más compacto, `rounded-control`, variantes principal/secundario (borde line, hover añil)/peligro/fantasma.
- Campos: `claseCampo` (borde line, foco añil, `aria-invalid` coral-d) + `claseEtiqueta`.
- `Seccion` (tarjeta blanca, borde line, rounded-card, p-4), `EstadoChip` (pill de color por estado), `Dialogo` (dialog nativo, foco atrapado, Escape), `Alerta`, `Vacio`/`DonNetoVacio` (estados vacíos con ilustración), `AvisoDemo` (marca de datos de ejemplo), `BotonCopiar`, `Logo` (casa añil con destellos coral/sol; `invertido` en fondos oscuros).
- Ilustraciones: SVG plano 2-3 tonos por material, contorno tinta #1B1846, personaje **Don Neto** (48 años, pañoleta amarilla, chaqueta añil, guantes coral, cinta de textil guatemalteco).
- Layout: mobile first; toques ≥ 44px; panel con barra lateral en desktop y barra inferior en móvil; tablas que se vuelven tarjetas en móvil.

## Tono del texto
- Español de Guatemala, al usuario de **tú** (nunca voseo). Frases cortas, concretas, de negocio.
- En lo que ve el cliente no se dice "app", "plataforma", "sistema" ni "CRM": "Fixer", "nuestro equipo", "te avisamos".
- Sin eyebrows (texto pequeño sobre títulos), sin relleno, sin párrafos largos, sin promesas que el flujo no cumple ("llega en minutos"). Precios siempre "desde" y confirmados por FIXER; no inventar montos ni texto legal.

## Do / Don't
- Do: tokens existentes, un CTA principal, espacio generoso, estados vacíos con Don Neto, foco visible, labels reales, montos en centavos con `formatoQ`, fechas en hora de Guatemala.
- Do: UX familiar (patrones conocidos: pestañas, kanban, drawer, Ctrl/⌘K), consistencia de marca en todas las pantallas.
- Don't: colores/fuentes nuevos, gradientes genéricos, íconos de stock mezclados, emojis como UI, texto de relleno, sombras pesadas en tarjetas, animaciones sin reduced-motion, librerías 3D pesadas.
