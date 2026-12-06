# Fixer — MVP

Piloto de **Fixer** (FIXO GT): limpieza de casas en Guatemala con personal verificado. El cliente pide, el equipo de FIXO cotiza, verifica la casa y asigna, y el personal confirma su llegada con QR o código, sube fotos y marca la salida. El cliente tiene 24 h para confirmar o reclamar.

## Estado

Rama de trabajo: **`develop`**. Ahí vive el producto para el piloto.

Todo el recorrido funciona en **mock** (datos en el navegador) y en **http** (web + API con PGlite en local):
- cliente: pedir, modos, pedir en 1 toque y autoservicio;
- personal: su día a día;
- equipo: bandeja, calendario, clientes, reportes y acciones rápidas.

Las reglas del negocio viven en `packages/domain` y tienen pruebas. La API (`apps/api`) cubre el mismo contrato que el mock.

**Para probar a mano:** `docs/probar-a-mano.md`. Ahí están las cuentas de prueba y los recorridos de cada papel.

Plan: `docs/superpowers/plans/2026-11-29-producto-real.md`. Estado: `docs/estado-actual.md`.

## Correrlo en local

Requiere Node 22+ y pnpm 10.

**Producto local (web + API):**

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local
# En apps/web/.env.local (obligatorio para el producto):
#   NEXT_PUBLIC_FIXER_DATOS=http
#   NEXT_PUBLIC_FIXER_API_URL=http://localhost:3510
#   NEXT_PUBLIC_FIXER_MOCK=1   # solo muestra el código en pantalla; los datos van a la API
cp apps/api/.env.example apps/api/.env
# En apps/api/.env: FIXER_CODIGO_EN_PANTALLA=1 y FIXER_TELEFONOS_PRUEBA=5555*
pnpm dev:http                                  # web :3000 + API :3510
```

Abre siempre `http://localhost:3000` (no mezcles con `127.0.0.1`: la cookie de sesión no viaja).

**Sin `NEXT_PUBLIC_FIXER_MOCK=1` nadie puede entrar todavía:** no mandamos SMS ni WhatsApp; el código de 6 dígitos solo aparece en pantalla con esa variable. Eso no es el modo mock de datos: con `NEXT_PUBLIC_FIXER_DATOS=http` todo vive en la API. Si cambias el `.env` con el servidor ya corriendo, reinícialo.

## Rutas

Todas las entradas usan teléfono + código, sin contraseña ni PIN. En modo de prueba el código aparece en pantalla. Entre un código y el siguiente de la misma entrada (cliente, personal o equipo) hay 30 segundos de espera; las entradas no se mezclan. Lo más rápido para probar es `/demo`: entra con cada cuenta de un clic.

Teléfonos de prueba (semilla mock/demo): equipo Andrea Ramírez (admin) `55550201` y Lucía Pérez (agente) `55550202`; personal aprobado Rosa Méndez `55550101`, Marta Coyoy `55550102` y Carmen Xicará `55550103`. Con API HTTP, el admin de la semilla usa `FIXER_ADMIN_TELEFONO` (por defecto `55550201`, el mismo de Andrea). No hay clientes de ejemplo: crea uno en `/crear-cuenta` con cualquier teléfono de 8 dígitos (nombre + primera casa). `/demo` crea a Gabriela Castillo (`41230011`) si no existe.

### Público (sin sesión)

| Ruta | Qué hace |
| --- | --- |
| `/` | Inicio con selector «Necesito un servicio / Quiero dar servicio» (se recuerda en la pestaña). Cliente: «Ingresar» → `/ingresar` y «Crear cuenta» → `/crear-cuenta`. Personal: «Ingresar» → `/proveedor/entrar` y «Postularme» → `/trabaja`. Con sesión: «Mi hogar», «Ir al panel» o «Mis servicios» |
| `/trabaja` | Postulación para trabajar con Fixer |
| `/terminos` · `/privacidad` | Términos y aviso de privacidad |
| `/s/[token]` | Seguimiento por enlace, sin la dirección |
| `/abrir` | Inicio al abrir Fixer instalado: lleva a Mi hogar, al personal o al panel según la sesión |
| `/sin-conexion` | Pantalla sin internet (la guarda el service worker) |

### Cliente — entra en `/ingresar` o crea su cuenta en `/crear-cuenta`

| Ruta | Qué hace | Sesión |
| --- | --- | --- |
| `/ingresar` | Teléfono → código → Mi hogar. Si el número no tiene cuenta, lo dice y ofrece crearla sin pedir otro código | — |
| `/crear-cuenta` | Cuenta nueva: teléfono → código → nombre + primera casa con pin. Si el número ya tenía cuenta, entra a Mi hogar y lo avisa. `/ingresar?modo=crear` redirige aquí | — |
| `/mi-hogar` | Casas, próximo servicio, «Repetir la última», limpiezas fijas (pausar, cancelar) y favoritas | Cliente |
| `/solicitar` | Pedir limpieza: casa, servicio, extras, día y turno, si se repite, notas, «Fixer elige» o «Con ofertas» (favorita o precio sugerido) y guardar la limpieza de siempre, con «Tu solicitud» | Cliente |
| `/mi-hogar/servicios/[id]` | Seguimiento: ofertas para comparar y elegir, precio, pago, quién llega (con calificación, favorita y «Pedir otra persona»), «llega en ~N min», chat, código/QR de llegada, confirmar o reclamar, cambiar la fecha o cancelar según la política, calificar con propina | Cliente |
| `/mi-hogar/servicios/[id]/recibo` | Recibo imprimible: desglose, propina, total y método de pago (no es factura) | Cliente |
| `/mi-hogar/historial` | Historial por casa con filtros (terminados, cancelados) y enlace a cada recibo | Cliente |
| `/mi-hogar/avisos` | Avisos de cada paso de sus servicios, con los no leídos (campana en la barra) | Cliente |
| `/mi-hogar/casas/nueva` · `/mi-hogar/casas/[id]` | Agregar o editar una casa y su pin (`/mi-hogar/propiedad/*` redirige aquí) | Cliente |
| `/mi-hogar/datos` | Mis datos: qué guardamos, para qué, quién lo ve y cuánto tiempo | Cliente |

### Personal — entra en `/proveedor/entrar` (solo aprobados y activos)

| Ruta | Qué hace | Sesión |
| --- | --- | --- |
| `/proveedor/entrar` | Teléfono → código | — |
| `/proveedor` | Inicio del día: lo pendiente por responder con su plazo, lo que sigue hoy, aviso si está en pausa y accesos a agenda, ganancias, calificaciones y disponibilidad | Personal |
| `/proveedor/agenda` | Hoy y los próximos días por turno, con días libres y pausa marcados | Personal |
| `/proveedor/ganancias` | Semana y mes: servicios, lo que recibe, propinas y detalle por servicio | Personal |
| `/proveedor/calificaciones` | Promedio, etiquetas más repetidas y últimos comentarios (sin datos del cliente) | Personal |
| `/proveedor/disponibilidad` | Días y turnos, municipios, días libres y «Pausar trabajos» | Personal |
| `/proveedor/trabajos` | Trabajos cerca: limpiezas «Con ofertas» de sus zonas, sin dirección; mandar o retirar oferta | Personal |
| `/proveedor/servicio/[id]` | «Voy en camino», llegada (QR, código o sin nadie), fotos antes/después, chat y salida | Personal |

### Equipo — entra en `/equipo/entrar` (sin enlace en el inicio; el rol sale de la cuenta)

| Ruta | Qué hace | Sesión |
| --- | --- | --- |
| `/equipo/entrar` | Teléfono → código | — |
| `/panel` | Bandeja: solicitudes, «Por confirmar» y reclamos. En escritorio: elegir varias y asignarlas a sus sugeridas, y atajos de teclado (`?` los muestra) | Agente o admin |
| `/panel/resumen` | Resumen del día (destino al entrar) | Agente o admin |
| `/panel/solicitud/[id]` | Cotizar, verificar pago y casa, asignar con la persona sugerida y sus motivos, evidencia y reclamos. Acciones rápidas: ficha del cliente, reenviar aviso y atajos (A, P, R, L, F) | Agente o admin |
| `/panel/solicitudes/nueva` | Pedir a nombre de un cliente que llamó | Agente o admin |
| `/panel/calendario` | Calendario de despacho: personas por turno (día o semana), lo que falta por asignar y asignar o reasignar con la persona sugerida | Agente o admin |
| `/panel/clientes` · `/panel/clientes/[id]` | Directorio con búsqueda y ficha del cliente: casas, historial, gasto, calificaciones que dio, reclamos, favoritas y limpiezas fijas | Agente o admin |
| `/panel/reportes` | Ingresos, servicios, cancelaciones, reclamos, calificación y tiempo hasta asignar, por día, semana o mes | Agente o admin |
| `/panel/postulaciones` · `/panel/proveedores` · `/panel/equipo` | Postulaciones, personal y equipo | Agente o admin |
| `/panel/bitacora` | Quién hizo qué y cuándo | Agente o admin |
| `/panel/ayuda` · `/panel/ajustes` | Ayuda y recorrido del panel; ajustes y «Borrar datos de prueba» | Agente o admin (ajustes: admin) |

### Demo — solo en modo de prueba

| Ruta | Qué hace | Sesión |
| --- | --- | --- |
| `/demo` | «Entrar como…» Gabriela (cliente), Andrea (admin), Lucía (agente) o Rosa (personal) con un clic; guion por escenas del servicio completo con la pantalla real de cada quien y «Hacerlo por mí»; «Todas las pantallas»; «Preguntas para Edgar» (de `docs/preguntas-para-edgar.md`). Enlace discreto desde `/equipo/entrar` y el pie del inicio | Ninguna. Sin modo de prueba muestra un aviso y no ofrece atajos |

## Más detalles

### Clientes que llaman por teléfono

En la bandeja, «Nueva solicitud» (`/panel/solicitudes/nueva`, agentes y admin): busca al cliente por nombre o teléfono o créalo a su nombre (nombre + teléfono, sin código), elige o agrega su casa, y sigue con servicio, extras, fecha y turno. La solicitud queda «Pedida por teléfono» y la bitácora guarda quién la hizo. El equipo no fija la ubicación de la casa ni acepta la privacidad: la primera vez que el cliente entra en `/ingresar` con su teléfono y su código, confirma su nombre completo y acepta el aviso (una sola vez).

### Instalar en el teléfono

Fixer se puede instalar en Android desde Chrome (manifest en `src/app/manifest.ts`, inicio en `/abrir`, que lleva a Mi hogar, al personal o al panel según la sesión).

- **Probar en Android:** abre el sitio publicado con HTTPS en Chrome. En Mi hogar o en la vista del personal aparece «Instalar Fixer en tu teléfono»; si no, menú ⋮ → «Instalar app» / «Agregar a la pantalla principal».
- **Sin conexión:** `public/sw.js` se registra solo en producción. Guarda la pantalla `/sin-conexion`, sus archivos y los íconos. Las pantallas siempre van a la red y no se guardan (pueden tener datos personales); `/api/` nunca pasa por el service worker. Si cambias `sw.js`, sube `VERSION`.
- **Íconos:** salen del logo de `@fixer/brand`. Para regenerarlos: `pnpm --filter @fixer/web iconos` (escribe `public/iconos/*`, `public/apple-touch-icon.png` y `public/icon.svg`).
- **Avisos (push), pendiente:** `sw.js` ya muestra avisos y abre la ruta del aviso (solo rutas de este sitio). Falta generar las claves VAPID (la pública en `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, la privada solo en el servidor), pedir permiso en el momento oportuno, guardar las suscripciones en el backend (fase 3) y enviar avisos sin datos personales en el texto.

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

`apps/api`: API propia con Hono + Drizzle + Zod sobre Postgres. En local usa **PGlite** (Postgres embebido, sin instalar nada) en `apps/api/.pglite` (no se sube). Para el piloto local usa `pnpm dev:http` (arriba). Sin `NEXT_PUBLIC_FIXER_DATOS=http` la web sigue en `mock`.

```bash
cp apps/api/.env.example apps/api/.env      # opcional: sin .env arranca en desarrollo con PGlite
pnpm dev:api                                # API en http://127.0.0.1:3510 (migra y siembra al arrancar)
pnpm --filter @fixer/api db:migrar          # solo migraciones
pnpm --filter @fixer/api db:semilla         # migraciones + semilla (catálogo, equipo y personal de prueba)
pnpm --filter @fixer/api db:generar         # nueva migración después de cambiar src/db/esquema.ts
pnpm --filter @fixer/api tarea:retencion    # borra fotos, DPI, chat y avisos vencidos (cron diario)
pnpm --filter @fixer/api build && pnpm --filter @fixer/api start   # servicio Node (dist/servidor.js)
```

**Web contra la API** (en `apps/web/.env.local`; el mismo host en las dos URLs, porque la cookie de sesión es `SameSite=Lax`):

```bash
NEXT_PUBLIC_FIXER_DATOS=http
NEXT_PUBLIC_FIXER_API_URL=http://localhost:3510
NEXT_PUBLIC_FIXER_MOCK=1          # para ver el código en pantalla (si la API lo manda)
```

y en `apps/api/.env`: `FIXER_CODIGO_EN_PANTALLA=1` con `FIXER_TELEFONOS_PRUEBA=5555*`. Después, `pnpm dev:http` levanta web y API. En desarrollo la API también imprime el código en su consola (solo los 2 últimos dígitos del teléfono).

- **Variables:** todas en `apps/api/.env.example` (entorno, puerto, `DATABASE_URL`, `FIXER_PEPPER`, orígenes, código en pantalla, migrar y sembrar al arrancar, archivos, retención, avisos, límite por IP, eventos en vivo y modo de pruebas).
- **Contrato completo:** en `http` funcionan los mismos métodos que en el mock: modos y ofertas, pedir en 1 toque, día a día del personal, operación del equipo, chat (oculta teléfonos y enlaces), «Voy en camino», panel por teléfono, postulaciones y bandeja de avisos.
- **Archivos:** fotos, comprobantes, CV y DPI se suben a `/v1/archivos`. El servidor revisa el tipo real y el tamaño y quita los metadatos (EXIF y ubicación). Se guardan en disco (`apps/api/.archivos`, no se sube) o en un almacén compatible con S3 (R2, B2, S3, MinIO) con `FIXER_S3_*`. La base solo guarda la referencia; se abren con enlaces que vencen y solo si a esa persona le toca verlos.
- **Eventos en vivo:** `GET /v1/eventos` (SSE con la cookie de sesión) avisa que algo cambió; la web vuelve a leer. Si se corta, reconecta y mientras tanto consulta cada 15 s. En funciones serverless cada instancia solo avisa de lo que pasa en ella: ahí manda la consulta periódica (pon `FIXER_SSE_DURACION_MAX_SEG` por debajo del tiempo máximo de la función).
- **Avisos:** cada aviso (código de acceso, cotización lista, persona asignada, en camino…) queda en una bandeja que el equipo ve en Bitácora, con el teléfono oculto. El adaptador de WhatsApp Cloud API tiene su lugar (`servicios/avisos.ts`) pero todavía no está. El código puede salir también por correo con Resend (`FIXER_RESEND_API_KEY`); sin esa llave no se manda nada. El correo no reemplaza a WhatsApp.
- **Seguridad del acceso:** el código se guarda como HMAC con `FIXER_PEPPER`; la sesión es un token aleatorio en una cookie httpOnly (Secure y `__Host-` fuera de desarrollo) y en la base solo su hash. Los límites (6 dígitos, 10 min, 5 intentos, 30 s entre códigos por entrada, 30 días) son los de `@fixer/domain` y se aplican en el servidor. La bitácora no se puede editar ni borrar: lo impide un trigger en la base.
- **Pruebas:** `pnpm --filter @fixer/api test` corre las pruebas de la API y las de contrato (el mismo escenario contra `MockRepository` y contra `HttpRepository`), con PGlite en memoria.
- **Límites y salud:** límite por IP (con hash, nunca en claro) en el acceso y en las postulaciones; detrás de un proxy activa `FIXER_CONFIAR_PROXY=1`. `GET /v1/salud` revisa la base y responde 503 si no contesta.
- **Salida a la nube, sin reescribir:** el servidor a comprar es un VPS de Vultr en Miami (4 GB, unos $24 al mes con respaldo). La base y las fotos van ahí, con una copia nocturna fuera del disco. Si nadie lo cuida, el piloto sigue en Vercel + Render + Supabase (Neon si Supabase no abre). Pon `DATABASE_URL`, `FIXER_ENTORNO=piloto|produccion`, `FIXER_PEPPER`, `FIXER_ORIGENES` y el almacén, corre `db:migrar` y despliega:
  - **Node (VPS o contenedor):** `pnpm --filter @fixer/api build && pnpm --filter @fixer/api start`, detrás de un proxy con HTTPS.
  - **Vercel:** proyecto con raíz `apps/api` (`vercel.json` y `api/index.js` ya están). No migra al arrancar: corre `db:migrar` en el despliegue. La retención va en un cron externo o en un Cron Job de Vercel.

  Lo que falta y las decisiones abiertas: `docs/estado-actual.md`.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @fixer/web test:e2e        # Playwright con el mock: Chromium 1440 px y Pixel 7 390 px
pnpm --filter @fixer/web test:e2e:http   # la misma suite contra la API (web 3611, API 3612)
```

Las pruebas de navegador levantan su propio Next en `127.0.0.1:3455` con el modo de prueba encendido (cámbialo con `FIXER_E2E_PUERTO`). En `http` también levantan la API en modo de pruebas (`FIXER_MODO_PRUEBAS=1`, solo en desarrollo): base y archivos en memoria, la hora que fija cada prueba y `/v1/pruebas/*` para volver a la semilla. No corras las dos suites a la vez en la misma carpeta: Next no deja dos `next dev` sobre el mismo `.next`. La primera vez instala el navegador con `pnpm --filter @fixer/web exec playwright install chromium-headless-shell`. Si `typecheck` falla por `.next/dev/types`, borra `apps/web/.next`.

## Estructura

```
apps/web            Next.js 16 (App Router). Carpetas por feature en src/features/*
packages/domain     Reglas de negocio puras: estados, transiciones, acceso, llegada, Q y hora GT
packages/data       Contrato FixerRepository + MockRepository + HttpRepository
apps/api            API Hono + Drizzle (PGlite en local; Postgres en piloto/producción)
packages/brand      Tokens de marca y logo
packages/config     tsconfig compartido
docs/               Diseño, decisiones, plan y estado
```

## Seguridad

- No hay secretos en el repositorio. Usa `apps/web/.env.example` como guía.
- Los datos de prueba no salen del navegador. Las fotos se guardan como miniaturas en el mock.
- El material de referencia de FIXO (HTML v6, logos, documentos) **no se versiona**.
