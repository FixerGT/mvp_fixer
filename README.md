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
| Equipo | `/equipo/entrar` (sin enlace en la landing) | `/panel`, `/panel/resumen`, `/panel/solicitud/[id]`, `/panel/solicitudes/nueva`, `/panel/postulaciones`, `/panel/proveedores`, `/panel/equipo`, `/panel/bitacora`, `/panel/ajustes` |

### Clientes que llaman por teléfono

En la bandeja, «Nueva solicitud» (`/panel/solicitudes/nueva`, agentes y admin): busca al cliente por nombre o teléfono o créalo a su nombre (nombre + teléfono, sin código), elige o agrega su casa, y sigue con servicio, extras, fecha y turno. La solicitud queda «Pedida por teléfono» y la bitácora guarda quién la hizo. El equipo no fija la ubicación de la casa ni acepta la privacidad: la primera vez que el cliente entra en `/ingresar` con su teléfono y su código, confirma su nombre completo y acepta el aviso (una sola vez).

### Instalar en el teléfono

Fixer se puede instalar en Android desde Chrome (manifest en `src/app/manifest.ts`, inicio en `/abrir`, que lleva a Mi hogar, al personal o al panel según la sesión).

- **Probar en Android:** abre el sitio publicado con HTTPS en Chrome. En Mi hogar o en la vista del personal aparece «Instalar Fixer en tu teléfono»; si no, menú ⋮ → «Instalar app» / «Agregar a la pantalla principal».
- **Sin conexión:** `public/sw.js` se registra solo en producción. Guarda la pantalla `/sin-conexion`, sus archivos y los íconos. Las pantallas siempre van a la red y no se guardan (pueden tener datos personales); `/api/` nunca pasa por el service worker. Si cambias `sw.js`, sube `VERSION`.
- **Íconos:** salen del logo de `@fixer/brand`. Para regenerarlos: `pnpm --filter @fixer/web iconos` (escribe `public/iconos/*`, `public/apple-touch-icon.png` y `public/icon.svg`).
- **Avisos (push), pendiente:** `sw.js` ya muestra avisos y abre la ruta del aviso (solo rutas de este sitio). Falta generar las claves VAPID (la pública en `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, la privada solo en el servidor), pedir permiso en el momento oportuno, guardar las suscripciones en el backend (fase 3) y enviar avisos sin datos personales en el texto.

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

## Backend local

`apps/api`: API propia con Hono + Drizzle + Zod sobre Postgres. En local usa **PGlite** (Postgres embebido, sin instalar nada) en `apps/api/.pglite` (no se sube). La web sigue en modo `mock` mientras no le digas otra cosa.

```bash
cp apps/api/.env.example apps/api/.env      # opcional: sin .env arranca en desarrollo con PGlite
pnpm dev:api                                # API en http://127.0.0.1:3510 (migra y siembra al arrancar)
pnpm --filter @fixer/api db:migrar          # solo migraciones
pnpm --filter @fixer/api db:semilla         # migraciones + semilla (catálogo, equipo y personal de prueba)
pnpm --filter @fixer/api db:generar         # nueva migración después de cambiar src/db/esquema.ts
```

**Web contra la API** (en `apps/web/.env.local`; el mismo host en las dos URLs, porque la cookie de sesión es `SameSite=Lax`):

```bash
NEXT_PUBLIC_FIXER_DATOS=http
NEXT_PUBLIC_FIXER_API_URL=http://localhost:3510
NEXT_PUBLIC_FIXER_MOCK=1          # para ver el código en pantalla (si la API lo manda)
```

y en `apps/api/.env`: `FIXER_CODIGO_EN_PANTALLA=1` con `FIXER_TELEFONOS_PRUEBA=5555*`. Después, `pnpm dev:http` levanta web y API. En desarrollo la API también imprime el código en su consola (solo los 2 últimos dígitos del teléfono).

- **Variables:** todas en `apps/api/.env.example` (entorno, puerto, `DATABASE_URL`, `FIXER_PEPPER`, orígenes, código en pantalla, migrar y sembrar al arrancar).
- **Seguridad del acceso:** el código se guarda como HMAC con `FIXER_PEPPER`; la sesión es un token aleatorio en una cookie httpOnly (Secure y `__Host-` fuera de desarrollo) y en la base solo su hash. Los límites (6 dígitos, 10 min, 5 intentos, 3 códigos por hora, 30 días) son los de `@fixer/domain` y se aplican en el servidor. La bitácora no se puede editar ni borrar: lo impide un trigger en la base.
- **Pruebas:** `pnpm --filter @fixer/api test` corre las pruebas de la API y las de contrato (el mismo escenario contra `MockRepository` y contra `HttpRepository`), con PGlite en memoria.
- **Salida a la nube, sin reescribir:** crea la base en Neon o Supabase (como Postgres plano) o en un VPS, pon `DATABASE_URL`, `FIXER_ENTORNO=piloto|produccion`, `FIXER_PEPPER` y `FIXER_ORIGENES`, corre `db:migrar` y despliega: `pnpm --filter @fixer/api build && node apps/api/dist/servidor.js` en un VPS (detrás de un proxy con HTTPS). Para funciones de Vercel se monta la misma app de Hono (`crearApp`) con su adaptador: falta ese archivo de entrada y probarlo, no las rutas. Lo que falta del servidor y el plan: `docs/estado-actual.md`.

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
