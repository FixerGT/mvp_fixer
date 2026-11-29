# Estado de Fixer — 29 nov 2026

Informe para retomar el trabajo a mano. Hora de Guatemala (UTC−6).  
Worktree: `/workspace/panel-control/worktrees/fixer-flujos`  
Rama: `feat/flujos-reales` @ `e64be6e` (`test(e2e): flujos reales`)  
Base: `feat/crm-layout-l` @ `b8ab897`  
24 commits en la rama. Sin push ni deploy.

La sesión de Cursor que endurecía los e2e del bloque G se detuvo a las **11:56**. El log `agentes-logs/cursor-ronda4.*` es de otra rama (`fixer-crm`, 28 nov) y no corresponde a este worktree. Hay cambios **sin commitear**: no se tocáron, no se descartaron.

---

## Decisiones de Opus (mandan)

Fuente: `docs/evaluacion-flujos-opus.md`. Plan: `docs/plan-flujos-reales.md`.

| Tema | Decisión |
|---|---|
| Casa | Se registra una vez al crear la cuenta. En cada solicitud solo se elige una casa guardada (o se agrega otra). La solicitud guarda `hogarId` + snapshot de tamaño, no vuelve a pedir dirección. |
| Privacidad | Sin metros cuadrados. Dirección exacta, referencias y acceso: el equipo los ve (queda en bitácora); el proveedor, solo si ya está asignado y desde el día anterior, y se ocultan 2 h después de terminar. Coordenadas: nadie las ve; solo sirven para medir la llegada. Sin fotos del interior en el alta. Fotos del servicio: cliente y equipo; se borran a los 30 días si no hay reclamo. Texto legal de privacidad lo redacta FIXO (fuera de alcance). |
| Verificación | No solo PIN. Cinco piezas: quién llega (foto + identidad verificada); llegada con hora, ubicación y foto de fachada; código de 4 dígitos si hay alguien (si no, igual se marca y el cliente recibe «¿No es así?»); ≥3 fotos antes y ≥3 después, tomadas en el momento; 24 h para confirmar o reclamar (si no responde, se confirma solo; al proveedor se le paga al confirmar). Reclamo lo resuelve el equipo con toda la evidencia. Efectivo permitido, con contraste de montos. |
| Login | Tres entradas separadas, un solo mecanismo: teléfono + código de 6 dígitos (vale 10 min, 5 intentos, 3 códigos por teléfono por hora, de un solo uso; sesión de 30 días). Sin contraseña ni PIN. `/ingresar` solo clientes (también desde la landing; si el teléfono no tiene cuenta, sigue el alta: nombre + primera casa). Equipo: `/equipo/entrar`, sin enlace en la landing; el rol sale de la cuenta. Proveedor: `/proveedor/entrar`, solo aprobados y activos. |
| Estado pegado | `/` es de cliente; `/trabaja` es de oficio. Nada de pestañas de rol en la landing. El borrador y el estado se limpian al cerrar sesión o cambiar de cuenta. |
| «Carrito» | No hay carrito de tienda. Hay un resumen fijo **«Tu solicitud»** (columna derecha en escritorio, barra abajo en móvil): casa, servicio, extras, fecha y precio «desde». |
| Landing | 6 secciones: portada, así funciona, por qué confiar (verificación; absorbe Equipo y Qué es Fixer), historia corta de Don Neto, oficios, preguntas y cierre. Espacio `py-24 md:py-32`. |
| Producto real | Semilla casi vacía: catálogo, 2 del equipo, 3 proveedores aprobados. 0 clientes, 0 solicitudes, 0 postulaciones. Sin «entrar con cuenta de ejemplo». |

Fuera de alcance (anotado, no hecho): mapa para fijar la casa, pagos con tarjeta reales, SMS/WhatsApp reales, verificación facial, texto legal nuevo.

---

## Bloques A–G

### A · Bugs de acceso y estado — **hecho**

| Paso | Commit |
|---|---|
| A1 entrada del equipo aparte | `21f521a` `fix(acceso): entrada del equipo aparte` |
| A2 landing sin rol | `fc6b469` `fix(landing): cliente y oficio son caminos distintos` |
| A3 borrador por cuenta | `ffcf4eb` `fix(estado): borrador por cuenta y limpieza al salir` |
| chore | `2d881c9` `chore(acceso): quita imports sin uso` |

E2e de acceso separado y de estado (landing + cuentas) **pasan** en la última corrida.

### B · Dominio — **hecho**

| Paso | Commit |
|---|---|
| B1 Hogar reemplaza Propiedad | `2f58931` |
| B2 solicitud por hogar con ítems | `b18bcbc` |
| B3 verificación de llegada/salida/confirmación | `c2f77b9` |
| B4 cuenta de proveedor | `33d0682` |

`metrosCuadrados` ya no aparece en `apps` ni `packages`. Queda una función interna `anchoPorM2` en la isométrica (no se pide en el formulario).

### C · Repositorio y mock — **hecho**

| Paso | Commit |
|---|---|
| C1 contrato | `506b7b1` `feat(data): contrato para hogares, verificación y proveedores` |
| C2 mock + vencimiento perezoso | `1b20658` `feat(data): mock con verificación y vencimiento perezoso` |

Semilla en `fixer-demo-v3`. Reloj inyectable en el mock; el cable e2e (`__FIXER_RELOJ`) está **sin commitear**.

### D · Web cliente — **hecho** (D1 sin commit propio)

| Paso | Estado | Commit |
|---|---|---|
| D1 cuenta + primera casa | Hecho, metido en D3 | (no hay `feat(cliente): cuenta y primera casa en un paso`) — vive en `c8b6701` (`asistente-crear-cuenta`, `formulario-hogar`) |
| D2 Mi hogar | Hecho | `09dcfc2` `feat(cliente): Mi hogar centrado en el próximo servicio` |
| D3 solicitud + «Tu solicitud» | Hecho | `c8b6701` `feat(cliente): solicitud por casa con resumen` |
| D4 seguimiento | Hecho | `69b965e` `feat(cliente): seguimiento con verificación` |
| chore isométrica sin m² | Hecho | `f4b7c0f` |

Rutas viejas `/mi-hogar/propiedad/*` redirigen a `/mi-hogar/casas/*`.  
Sin commitear: `detalle-seguimiento.tsx` también muestra «¿Todo bien?» / reclamo si `puede('abrir_disputa')`, no solo si `puede('confirmar_servicio')`.

### E · Web proveedor — **hecho**

| Paso | Commit |
|---|---|
| E1 acceso y lista | `8b2498f` `feat(proveedor): acceso por teléfono y servicios de hoy` |
| E2 llegada, fotos y salida | `9c971f6` `feat(proveedor): llegada, fotos y salida` |
| sesión + lint | `ca014c1` `feat(acceso): sesión de proveedor y ajustes de lint` |

El código mock de 6 dígitos **solo se muestra** si `NEXT_PUBLIC_FIXER_MOCK=1`. `pnpm dev` no lo exporta hoy (sí el e2e).

### F · CRM y landing — **casi hecho**

| Paso | Estado | Commit |
|---|---|---|
| F1 verificación y reclamos en el panel | Hecho, con restos | `20f0c68` |
| F2 landing de 6 secciones | Hecho en código usado; no se borraron 2 archivos | `e923a3f` |

Restos de F1: `AvisoDemo` sigue en la barra del panel y en el diálogo Ingresar de la landing (el plan lo dejaba solo en `/proveedor/entrar`). `reiniciar-demo.tsx` quedó muerto; en Ajustes ya está «Borrar datos de prueba».  
Restos de F2: `equipo.tsx` y `que-es-fixer.tsx` siguen en HEAD; el working tree los borra (ya no los importa `landing.tsx`).

### G · E2e Playwright — **a medias**

| Paso | Estado | Commit |
|---|---|---|
| G1 infra (config, `test:e2e`, utils, puerto 3455, Chromium 1440 + Pixel 7 390) | Hecho | `e2d1236` `test(e2e): Playwright` |
| G2 specs de flujos reales | Esqueleto commiteado (el commit `e64be6e` solo borra 1 línea). El endurecimiento está sin commitear y los flujos largos **no pasan**. | `e64be6e` + working tree |

Docs previos al código: `c46f19d`, `d3042bc`, `4d42275`.

---

## Cambios sin commitear

`git status` / `git diff --stat` al momento del informe (nada staged):

```
 M apps/web/e2e/cliente-punta-a-punta.spec.ts
 M apps/web/e2e/postulacion.spec.ts
 M apps/web/e2e/utils.ts
 M apps/web/e2e/ventana-auto.spec.ts
 M apps/web/e2e/verificacion-sin-cliente.spec.ts
 D apps/web/src/features/landing/components/equipo.tsx
 D apps/web/src/features/landing/components/que-es-fixer.tsx
 M apps/web/src/features/seguimiento/components/detalle-seguimiento.tsx
 M apps/web/src/shared/lib/repositorio.ts
?? apps/web/e2e/flujo-helpers.ts          (247 líneas, helpers del flujo largo)
```

9 archivos tracked: **160 inserciones, 130 borrados**. Más el helper sin trackear.

Qué es cada cambio:

- **E2e:** helpers compartidos, reloj inyectable (`fijarReloj` + `repositorio.ts` lee `globalThis.__FIXER_RELOJ` para no congelar los timers de Playwright), selectores más robustos, `test.skip` solo por proyecto (móvil vs escritorio).
- **App:** el seguimiento permite reclamar aunque el estado no sea «confirmar»; se borran dos componentes de landing que F2 ya no usa.

No commitear a ciegas: los flujos largos todavía fallan.

---

## Checks (corridos el 29 nov ~12:08–12:10, **sin arreglar nada**, con los cambios sin commitear)

| Comando | Resultado |
|---|---|
| `pnpm lint` | **Pasa.** 1 tarea, 10.8 s. Sin warnings. |
| `pnpm typecheck` | **Pasa.** 4 paquetes, 4.1 s. |
| `pnpm test` | **Pasa.** 200 tests en 37 archivos: domain 66 (8 archivos), data 31 (6), web 103 (23). 0 fallos. |
| `pnpm build` | **Pasa.** 6.2 s. Rutas listadas abajo, sin error. |
| `pnpm --filter web test:e2e` | **No está en verde.** No lo volví a correr completo (tarda y deja el puerto 3455 ocupado). |

### Última corrida e2e (11:27–11:39, interrumpida con SIGTERM al detener la sesión)

34 tests, 1 worker, timeout 120 s. Exit 143. Conteo hasta el corte:

- **Pasan (23):** a11y, acceso-separado (2), estado-cuentas, estado-landing (hero; CTA de equipo en Chromium), privacidad, postulacion «muestra formulario», movil-layout en `mobile-chrome` (`/`, `/ingresar`, `/trabaja`, `/equipo/entrar`). Lo mismo en ambos proyectos salvo donde hay skip.
- **Fallan (5), todos por timeout de 2.0 min:**
  1. `cliente-punta-a-punta` — flujo cliente → equipo → proveedor → confirmación (Chromium y mobile-chrome)
  2. `postulacion` — postulación aprobada puede entrar como proveedor (Chromium; skip en móvil: «aprobación en panel, layout de escritorio»)
  3. `ventana-auto` — la ventana de 24 h vence sola (Chromium; no alcanzó a correr en móvil)
  4. `verificacion-sin-cliente` — reclamo por llegada con baja confianza (Chromium; no alcanzó a correr en móvil)
- **Skip intencional (por proyecto):** variante móvil del flujo largo (está escrita, se salta en Chromium), CTA de equipo en mobile-chrome, postulación aprobada en mobile-chrome, movil-layout en Chromium.

Un reintento posterior de `cliente-punta-a-punta` con timeout de 300 s **también falló**. Motivo: espera `getByRole('checkbox').filter({ hasText: /privacidad/i })` y no lo encuentra, aunque en la página sí está el checkbox «Acepto el aviso de privacidad» (el nombre accesible incluye el enlace «Leer el aviso»; el texto no está en el checkbox). El flujo sí llega al paso 4 «Revisa y envía» con casa, base y extra en el resumen.

Al generar este informe quedaba un Playwright huérfano: `playwright test e2e/cliente-punta-a-punta.spec.ts:19 --project=chromium --timeout=300000` con `next dev --port 3455`, arrancado a las **12:05**. Si lo ves vivo, es de la sesión detenida, no un encargo nuevo.

Criterios globales del plan (grep): `metrosCuadrados` = 0; `equipo=1|0`, `CONTRASENA_DEMO_CLIENTES`, `PIN de demostración`, `use-cliente-demo`, `SelectorCliente` = 0; `useState<Rol>` = 0.

---

## Feedback tuyo vs estado

| Pedido | Estado |
|---|---|
| Casa una vez; en la solicitud solo se elige | Hecho. Alta en 2 pasos (datos + casa). `/solicitar` no pide dirección ni m². |
| Sin metros cuadrados (dato sensible / poco útil) | Hecho en dominio, formularios y contrato. Residuo interno: `anchoPorM2` en la isométrica. |
| Verificar el servicio aunque el cliente no esté | Modelado y pantallas hechas (llegada con/sin código, alerta, fotos, 24 h, reclamos en el CRM). El e2e de esa variante **no pasa** todavía. |
| Login del equipo aparte, en `/equipo/entrar` | Hecho. `/ingresar` no tiene pestaña de equipo. E2e de acceso **pasa**. |
| CTA/estado de la landing que se quedaba en «Trabaja con Fixer» | Hecho. `/` y `/trabaja` son caminos distintos. E2e de landing **pasa** en escritorio. |
| Carrito | Hecho como resumen «Tu solicitud», no como tienda (decisión de Opus). |
| Landing con buen espaciado, menos carga en una sola vista | Estructura de 6 secciones y `py-24 md:py-32` commiteada. Hay que validarlo a ojo; no hay QA visual formal. |
| Que el flujo sea real, no una demo de ejemplos | Semilla vacía de clientes/solicitudes. Quedan avisos «demo» en la barra del panel y en el diálogo Ingresar. El recorrido de punta a punta **aún no está verde en e2e**. |

---

## Mapa de rutas

### Cliente

| Ruta | Qué es |
|---|---|
| `/` | Landing (cliente) |
| `/ingresar` · `/ingresar?modo=crear` | Teléfono → código. Cuenta nueva: nombre + primera casa |
| `/solicitar` | Pedir limpieza (elige casa) |
| `/mi-hogar` | Casa, próximo servicio, confirmación |
| `/mi-hogar/casas/nueva` · `/mi-hogar/casas/[id]` | Alta / edición de casa |
| `/mi-hogar/propiedad/*` | Redirect a `/mi-hogar/casas/*` |
| `/mi-hogar/servicios/[id]` | Seguimiento con sesión |
| `/mi-hogar/datos` | Mis datos: qué guardamos, para qué, quién lo ve y cuánto tiempo |
| `/s/[token]` | Seguimiento por enlace (sin dirección) |
| `/terminos` · `/privacidad` | Legal |

### Proveedor

| Ruta | Qué es |
|---|---|
| `/trabaja` | Postulación |
| `/proveedor/entrar` | Teléfono + código |
| `/proveedor` | Servicios de hoy / próximos |
| `/proveedor/servicio/[id]` | Llegada, fotos, salida |

### Equipo (CRM, layout en L)

| Ruta | Qué es |
|---|---|
| `/equipo/entrar` | Teléfono + código. Sin enlace en la landing. `robots: noindex`. |
| `/panel` | Bandeja (incluye «Por confirmar» y «Reclamos») |
| `/panel/resumen` | Destino post-login |
| `/panel/solicitud/[id]` | Detalle + verificación + resolver reclamo |
| `/panel/postulaciones` · `/panel/proveedores` · `/panel/equipo` | Talento y equipo |
| `/panel/bitacora` · `/panel/ayuda` · `/panel/ajustes` | Bitácora, recorrido, borrar datos de prueba (admin) |

---

## Cómo correrlo en local

En esta máquina el worktree ya tiene `node_modules`. Node 22+ y pnpm 10.28.1. Si `pnpm` falla por Corepack, exportá `COREPACK_HOME="$HOME/.cache/corepack"`.

```bash
cd /workspace/panel-control/worktrees/fixer-flujos
pnpm install
NEXT_PUBLIC_FIXER_MOCK=1 pnpm dev    # http://localhost:3000
# checks
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter web test:e2e           # levanta Next en 127.0.0.1:3455
```

Sin `NEXT_PUBLIC_FIXER_MOCK=1`, el código de 6 dígitos no aparece en pantalla en ninguna de las tres entradas (solo se guarda en el mock), así que nadie puede entrar. El `README.md` de la raíz está desactualizado (no lista las rutas nuevas ni esta variable).

### Credenciales de la semilla (fase 1, datos en `localStorage`)

Ya no hay contraseña ni PIN. Todas las cuentas entran con teléfono + código; con `NEXT_PUBLIC_FIXER_MOCK=1` el código sale en pantalla («Modo de prueba»).

No hay clientes de ejemplo: en `/ingresar` escribe cualquier teléfono de 8 dígitos y, como no tiene cuenta, sigue el alta (nombre + primera casa).

**Equipo** — `/equipo/entrar`:

- Andrea Ramírez (admin) · `55550201`
- Lucía Pérez (agente) · `55550202`

**Proveedores** ya aprobados — `/proveedor/entrar`:

- Rosa Méndez · `55550101`
- Marta Coyoy · `55550102`
- Carmen Xicará · `55550103`

Si un teléfono pide más de 3 códigos en una hora, hay que esperar (o borrar los datos de prueba en Ajustes).

---

## Siguientes pasos (prioridad)

1. **Dejá los cambios sin commitear.** Son el intento de hacer pasar G2. No hacer `git checkout --` ni `git clean`.
2. **Arreglar los e2e largos** (lo que bloquea declarar el flujo «real»): selector del checkbox de privacidad en «Revisa y envía»; postulación → aprobación → login de proveedor; reloj de 24 h; llegada sin código + reclamo. Después un commit único de G2, no el `e64be6e` casi vacío.
3. **Ensayo manual del recorrido** (hoy hay presentación): crear cuenta + casa → solicitar eligiendo la casa → equipo cotiza / pago mock / asigna → proveedor llega (con y sin código) → fotos → confirmar o reclamar. Con `NEXT_PUBLIC_FIXER_MOCK=1`.
4. **Cerrar restos de F:** borrar de verdad `equipo.tsx` y `que-es-fixer.tsx`; quitar `AvisoDemo` del panel y del diálogo de la landing; eliminar `reiniciar-demo.tsx` si ya no se importa.
5. **Dev local:** poner `NEXT_PUBLIC_FIXER_MOCK=1` en el script `dev` o en un `.env.local` (sin subirlo con secretos). Actualizar el `README` de rutas y credenciales.
6. **QA visual** de landing (espaciado) y CRM en L, en 390 px y 1440 px. El plan pide un solo `Boton principal` por pantalla: conviene revisarlo a mano.
7. **No push, no deploy** hasta que lo confirmes.

