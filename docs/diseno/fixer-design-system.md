---
name: fixer-design-system
description: >-
  Use when designing or coding any screen, component, illustration or copy for
  Fixer (or a project told to follow Fixer's look): colors, fonts, spacing,
  components, tone and do/don't.
---
# Fixer design system

Source of truth in the repo: `packages/brand/src/tokens.css` + `tokens.ts`, `apps/web/src/app/globals.css`, `shared/ui/*`, `features/panel-shell/components/ui.tsx`, `AGENTS.md`. Read those first; never invent new tokens. The old WordPress site is NOT the visual reference.

## Color
| Token | Hex | Use |
|---|---|---|
| anil | #3b33e6 | Brand, primary button, links, focus, logo |
| anil-d | #17155e | Button press shadow, dark brand backgrounds |
| anil-l | #e6e5ff | Soft hover, chips, selection |
| cielo | #eef1ff | Soft section backgrounds |
| sol | #ffb81c | Warm accent, `sol` button, ::selection |
| sol-l / sol-d | #fff0c7 / #6b4800 | Notices, pending chip / sol button shadow |
| coral | #ff5a47 | Logo spark, alerts |
| coral-l / coral-d | #ffe3df / #9e2416 | Error background / error text |
| ok / ok-l | #0f7b4b / #ddf5e9 | Success, closed, verified |
| bg | #f8f8ff | Page background |
| ink | #14123f | Main text |
| mut | #4a4970 | Secondary text, labels |
| line | #dcdbf0 | Card and field borders |
| soft | #f3f2ff | Neutral backgrounds |
| illustration ink | #1B1846 | SVG outlines |
Tailwind classes `bg-anil`, `text-ink`, `border-line`... AA contrast always.

## Type
- Gabarito (`font-head`): h1-h3, 800, tracking -0.025em, line-height 1.05, `text-wrap: balance`.
- Figtree (`font-body`): public site text, line-height 1.55.
- Onest (`font-ui`): product screens. Panel titles 20px semibold, body 13.5px, labels 12.5px semibold `text-mut`, chips 12px.

## Shape, space, motion
- Radii: 8px controls, 16px cards/dialogs, 999px public buttons and chips.
- 4-based spacing (4..128), generous: public sections 64-128, cards p-4/p-6, gaps 12-24.
- Shadow only on floating elements (`--float`); cards are flat with `line` border.
- Easing `--ease-clic` cubic-bezier(.34,1.56,.64,1), `--ease-out` cubic-bezier(.16,1,.3,1). GSAP only on landing, deferred. Always respect `prefers-reduced-motion`.
- Budget: initial JS <= 200 KB gz, LCP <= 2.5s on 4G, no three.js (light 3D in CSS/SVG).

## Components
- Public `Boton`: principal (anil with sinking anil-d shadow), sol, secundario (2px anil border), fantasma, peligro; min height 52px, pill. One primary per screen.
- `BotonPanel` (compact, rounded-control), fields `claseCampo` + `claseEtiqueta`, `Seccion`, `EstadoChip`, `Dialogo` (native dialog, focus trap), `Alerta`, `DonNetoVacio` empty states, `AvisoDemo`, `BotonCopiar`, `Logo` (anil house with coral/sol sparks; `invertido` on dark).
- Illustrations: flat SVG, 2-3 tones, #1B1846 outline; mascot Don Neto (48, yellow headscarf, anil jacket, coral gloves, Guatemalan textile band).
- Layout: mobile first, touch targets >= 44px, sidebar on desktop and bottom bar on mobile, tables become cards on mobile.

## Copy
- Guatemalan Spanish, address the user as **tú** (never voseo). Short, concrete sentences.
- Customer-facing text never says "app", "plataforma", "sistema" or "CRM": say "Fixer", "nuestro equipo", "te avisamos".
- No eyebrow text above titles, no filler, no long paragraphs, no promises the flow can't keep. Prices always "desde" and confirmed by FIXER; never invent amounts or legal text.

## Do / Don't
- Do: existing tokens, one primary CTA, generous space, Don Neto empty states, visible focus, real labels, money in cents via `formatoQ`, dates in Guatemala time, familiar UX patterns (tabs, kanban, drawer, Ctrl/Cmd+K).
- Don't: new colors or fonts, generic gradients, mixed stock icons, emojis as UI, filler text, heavy card shadows, motion without reduced-motion, heavy 3D libraries.

## Steps for a new screen
1. Read the repo token/UI files above and reuse existing components.
2. Sketch the flow with familiar patterns; one primary action per screen.
3. Build mobile first, then desktop; check contrast and focus.
4. Write copy with the rules above; mark example data with `AvisoDemo`.
5. Screenshot mobile + desktop and compare against existing screens for consistency.
