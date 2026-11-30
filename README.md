# Fixer — MVP

Piloto de **Fixer** (FIXO GT): limpieza de casas en Guatemala con personal verificado. El cliente pide, el equipo de FIXO cotiza, verifica la casa y asigna, y el personal confirma su llegada con QR o código, sube fotos y marca la salida. El cliente tiene 24 h para confirmar o reclamar.

## Estado

Fase 1: todo el recorrido funciona con datos que viven en el navegador (`localStorage`). Las reglas del negocio ya son las reales: viven en `packages/domain` y tienen pruebas. Plan completo en `docs/superpowers/plans/2026-11-29-producto-real.md`; estado al día en `docs/estado-actual.md`.

## Correrlo en local

Requiere Node 22+ y pnpm 10.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # NEXT_PUBLIC_FIXER_MOCK=1
pnpm dev                                       # http://localhost:3000
```

Con `NEXT_PUBLIC_FIXER_MOCK=1` el código de acceso de 6 dígitos aparece en pantalla («Modo de prueba»). Sin esa variable nadie puede entrar. `.env.local` no se sube.

## Acceso

Las tres entradas usan teléfono + código (sin contraseña ni PIN). Cada teléfono puede pedir 3 códigos por hora; si te pasas, espera o usa «Borrar datos de prueba» en Ajustes del panel.

| Cuenta | Entrada | Rutas principales |
| --- | --- | --- |
| Cliente | `/ingresar` (también desde la landing) | `/solicitar`, `/mi-hogar`, `/mi-hogar/servicios/[id]`, `/mi-hogar/casas/*`, `/mi-hogar/datos`, `/s/[token]` (seguimiento por enlace) |
| Personal | `/proveedor/entrar` (solo aprobados) | `/proveedor`, `/proveedor/servicio/[id]`; postulación en `/trabaja` |
| Equipo | `/equipo/entrar` (sin enlace en la landing) | `/panel`, `/panel/resumen`, `/panel/solicitud/[id]`, `/panel/postulaciones`, `/panel/proveedores`, `/panel/equipo`, `/panel/bitacora`, `/panel/ajustes` |

### Teléfonos de prueba (semilla)

No hay clientes de ejemplo: en `/ingresar` usa cualquier teléfono de 8 dígitos y sigue el alta (nombre + primera casa).

- Equipo: Andrea Ramírez (admin) `55550201` · Lucía Pérez (agente) `55550202`
- Personal aprobado: Rosa Méndez `55550101` · Marta Coyoy `55550102` · Carmen Xicará `55550103`

## Mapa y «Voy en camino»

- **Mapa:** MapLibre (`maplibre-gl` 6.18.0), cargado aparte y solo en el navegador (`src/features/mapa`). Se inclina y se gira; edificios en 3D solo si el estilo trae datos de edificios.
- **Pin de la casa:** opcional, en el alta y al editar la casa. Lo ven el cliente, el equipo (queda en la bitácora al abrirlo) y la persona asignada desde el día anterior hasta 2 h después de terminar. Moverlo más de 100 m vuelve a pedir la verificación de la casa.
- **«Voy en camino»:** el día del servicio la persona asignada avisa que sale. Mientras su pantalla está abierta manda su ubicación (cada ~30 s o al moverse más de 50 m). Solo se guarda la última y se borra al llegar. El cliente ve «Rosa va en camino · llega en ~12 min».

| Variable | Para qué | Sin ella |
| --- | --- | --- |
| `NEXT_PUBLIC_MAPA_ESTILO_URL` | Estilo del mapa (p. ej. MapTiler con clave restringida por dominio) | Mosaicos de OpenStreetMap con su atribución. Su política no permite uso intensivo: solo para el piloto. |
| `NEXT_PUBLIC_RUTAS_URL` | Servicio de rutas compatible con OSRM para el tiempo de llegada | Línea recta × 1.4 a 18 km/h (`fixo.config.ts`). El OSRM público es de demostración: no lo uses de forma intensiva. |

Las pruebas de navegador usan un estilo sin mosaicos (`public/mapa/estilo-sin-mosaicos.json`): no dependen de la red.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @fixer/web test:e2e   # Playwright: Chromium 1440 px y Pixel 7 390 px
```

Las pruebas de navegador levantan su propio Next en `127.0.0.1:3455` con el modo de prueba encendido. La primera vez instala el navegador con `pnpm --filter @fixer/web exec playwright install chromium-headless-shell`. Si `typecheck` falla por `.next/dev/types`, borra `apps/web/.next`.

## Estructura

```
apps/web            Next.js 16 (App Router). Carpetas por feature en src/features/*
packages/domain     Reglas de negocio puras: estados, transiciones, acceso, llegada, Q y hora GT
packages/data       Contrato FixerRepository + MockRepository. En la fase 3, HttpRepository
packages/brand      Tokens de marca y logo
packages/config     tsconfig compartido
docs/               Diseño, decisiones, plan y estado
```

## Seguridad

- No hay secretos en el repositorio. Usa `apps/web/.env.example` como guía.
- Los datos de prueba no salen del navegador. Las fotos se guardan como miniaturas en el mock.
- El material de referencia de FIXO (HTML v6, logos, documentos) **no se versiona**.
