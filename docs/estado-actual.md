# Estado de Fixer — 4 dic 2026

Informe para retomar el trabajo a mano. Hora de Guatemala (UTC−6).

## Piloto en `develop` (4 dic 2026)

- Rama canónica: **`develop`** (absorbió `feat/producto-real` + `feat/api-3c`).
- Arranque del piloto local: `pnpm dev:http` (web `:3000` + API `:3510` con PGlite).
- En `http` ya no quedan métodos `NO_IMPLEMENTADO` del contrato: modos, pedido en 1 toque, día a día del personal, operación del equipo, avisos y autoservicio van por la API (migración `0003_personal_y_pedido_rapido`).
- Worktrees de agentes bajo `.claude/worktrees` se limpiaron; el trabajo nuevo sale de `develop`.
- Pendiente de producto (no bloquea el ensayo local): WhatsApp/SMS reales, push VAPID, pagos con tarjeta/FEL, cron de retención y deploy con Postgres + secretos.

Guía a mano: `docs/probar-a-mano.md`. Decisiones abiertas: `docs/preguntas-para-edgar.md`.

---

## Histórico — Fase 3B (2 dic, rama `feat/backend-3b`)

En `http` la web funciona igual que en `mock` para el recorrido base de 3B. Todo pasa por las reglas de `@fixer/domain`, en una transacción con su evento de bitácora.

- **Chat:** tablas `chats` y `mensajes`; abre, cierra y reasigna con `sincronizarChat`, oculta teléfonos, correos y enlaces, límite por minuto y borrado de mensajes vencidos (`chat_mensajes_borrados`).
- **«Voy en camino»:** `posiciones_en_camino`, una fila por servicio, sin historial; se borra al llegar o al terminar. La bitácora no guarda coordenadas.
- **Por teléfono:** `crearClientePorEquipo`, `crearSolicitudPorEquipo` y `completarCuentaCliente`, con idempotencia.
- **Postulaciones:** tabla `postulaciones` con CV como archivo; aprobar crea a la persona del personal en la misma transacción.
- **Archivos:** interfaz `Almacen` con disco (desarrollo, `apps/api/.archivos`), memoria (pruebas) y S3 compatible (`@aws-sdk/client-s3` 3.1170.0). Al subir: tipo real por los primeros bytes, tamaño y sin metadatos (EXIF, XMP, ubicación). La base guarda solo la referencia (`archivos`). Descarga solo con enlace que vence (HMAC en disco; firmado en S3) y permiso por actor: foto (cliente dueño, persona asignada, equipo), comprobante (cliente dueño, equipo), CV y DPI (equipo). Un archivo sirve para una sola acción. Retención: `pnpm --filter @fixer/api tarea:retencion` (archivos vencidos, sueltos de más de 24 h, chat, sesiones, códigos, avisos de más de 30 días y límites).
- **Eventos en vivo:** `GET /v1/eventos` (SSE, cookie de sesión). Solo avisa «algo cambió» a quien le toca; `HttpRepository` vuelve a leer, reconecta con espera creciente y, sin conexión, consulta cada 15 s. **Límite:** en serverless cada instancia solo avisa lo suyo; ahí manda la consulta periódica.
- **Avisos:** interfaz `Notificador`; hoy `bandeja` (tabla `avisos`, teléfono oculto, el código nunca se guarda). El equipo la ve en Bitácora. `FIXER_AVISOS=whatsapp` queda reservado y falla al arrancar hasta que exista el adaptador. El código también puede salir por correo (Resend) si hay `FIXER_RESEND_API_KEY` y la cuenta ya tiene correo; sin llave no se manda nada. WhatsApp sigue siendo el camino de la clienta.
- **Endurecer:** límite por IP con hash (acceso 60/h, público 30/h), salud con `select 1` (503 si falla), entrada para Vercel (`apps/api/vercel.json`, `api/index.js`, `src/vercel.ts`) y para Node (`start`), migración versionada `0002_fase_3b`.
- **Modo de pruebas** (`FIXER_MODO_PRUEBAS=1`, solo en desarrollo): hora por cabecera `X-Fixer-Reloj`, `/v1/pruebas/reiniciar`, `/estado` y `/coordenadas-casa`. Lo usa la suite e2e en `http`.
- **Web (módulos propios):** `features/archivos` (subir comprobante y CV; «Ver archivo» con enlace que vence) y `features/avisos` (bandeja en Bitácora). Las fotos del servicio las sube `HttpRepository` antes de mandar la acción.

**Decisiones abiertas (para ti o Edgar):**

1. **Servidor a comprar:** un VPS de Vultr en Miami (2 procesadores, 4 GB, 80 GB, unos $24 al mes con respaldo). La base y las fotos viven ahí. Cada noche sale una copia fuera del disco. No se compra un Postgres aparte. Si nadie va a cuidarlo, el piloto sigue en Vercel + Render + Supabase (Postgres normal y almacén S3; Neon si Supabase no abre). Detalle en `docs/propuesta-avisos-y-despliegue.docx`.
2. WhatsApp Cloud API: cuenta de Meta, plantillas aprobadas y número. Falta el adaptador del `Notificador`. La propuesta está en el mismo Word.
3. **Mientras el VPS no esté comprado:** la web en Vercel y la API en Render (siempre encendida: códigos, avisos al momento y borrado de fotos). Vercel solo no alcanza, porque cada función avisa nada más lo suyo.
4. Retención: días por defecto del dominio; se cambian con `FIXER_RETENCION_*`. Falta programar el cron.

---

## Fase 3A — Backend real (30 nov, rama `feat/backend`)

API propia en `apps/api` (Hono + Drizzle + Zod) sobre Postgres; en local y en pruebas, PGlite. La web elige `mock` (por defecto) o `http` con `NEXT_PUBLIC_FIXER_DATOS`. Cómo correrlo: README, «Backend local».

**Tablas:** `servicios`, `usuarios`, `proveedores`, `clientes`, `hogares` + `hogares_privado` (dirección, referencias, acceso, pin y personas de confianza, aparte), `solicitudes` (columnas para buscar y decidir permisos + la solicitud completa del dominio en `jsonb`), `idempotencia`, `bitacora` (solo agregar: trigger contra UPDATE, DELETE y TRUNCATE), `codigos_acceso` (solo HMAC), `sesiones` (solo hash del token), `permisos_alta` (solo hash). Secuencia `solicitud_codigo_seq` para `FX-0001`. Migraciones en `apps/api/drizzle/`.

**En el servidor (mismas reglas de `@fixer/domain`):** acceso completo (pedir y verificar código, alta de cliente, cerrar sesión, sesión actual), clientes y casas (`vistaHogar` por actor y momento; el equipo deja `vio_direccion`), catálogo de servicios, personal y equipo (cambios solo de admin, con bitácora), crear y consultar solicitudes (cliente, personal asignado y equipo), acciones con `aplicar()` + evento en una sola transacción, códigos de llegada solo al cliente dueño, verificación de la casa y bitácora. Vencimiento de la ventana de 24 h al leer (como el mock). El actor sale de la cookie; el que llega en los argumentos se ignora. Nuevas reglas del dominio: `participaEnSolicitud` (dueño, asignada o equipo) y `vistaSeguimientoPorEnlace` (el enlace `/s/[token]` no lleva ubicaciones ni fotos).

**`NO_IMPLEMENTADO` en `HttpRepository` (fase 3B, ya hecho; ver arriba):**

| Métodos | Plan 3B |
| --- | --- |
| `crearPostulacion`, `listarPostulaciones`, `obtenerPostulacion`, `moverPostulacion`, `agregarNotaPostulacion` | Tabla `postulaciones` + CV en almacenamiento S3 compatible con enlaces que vencen; aprobar crea el proveedor en la misma transacción. |
| `listarMensajes`, `enviarMensaje`, `marcarLeidos`, `noLeidos` | Tabla `mensajes` con las reglas de `chat/reglas.ts` (quién, cuándo, ocultar contactos, límite por minuto) y SSE para recibirlos al momento. |
| `actualizarPosicion`, `posicionEnCamino` | Tabla de última posición por solicitud (sin historial, se borra al llegar) y SSE. |
| `crearClientePorEquipo`, `crearSolicitudPorEquipo`, `completarCuentaCliente` | Panel que pide por teléfono, con las funciones de `cliente/cuenta.ts` y `solicitud/por-telefono.ts`. |

También para 3B: fotos del servicio y comprobantes en almacenamiento S3 compatible con enlaces que vencen (hoy la miniatura viaja en la solicitud, como en el mock), envío real del código por WhatsApp o SMS (interfaz `EnviadorCodigos` lista; hoy solo consola de desarrollo), límite por IP en el acceso, entrada para funciones de Vercel, y que el mock también use `vistaSeguimientoPorEnlace`. En modo `http` las pantallas que leen algo pendiente se quedan cargando y dejan un aviso en la consola.

## Modos y pedido en 1 toque (rama `feat/modos-y-pedido-rapido`)

«Fixer elige» (rápido) y «Con ofertas», favoritas, limpieza de siempre por casa, «Repetir la última» y limpiezas fijas. Reglas en `@fixer/domain` (`solicitud/modos.ts`, `ofertas.ts`, `recurrencia.ts`, `repetir.ts`, `hogar/preferencias.ts`, `cliente/favoritas.ts`, `personal/reputacion.ts`); plazos, límites, comisión y descuento en `FIXO_CONFIG.modos`, `recurrencia` y `favoritas`. Lo que Edgar decide: sección 11 de `docs/preguntas-para-edgar.md`.

**Acciones nuevas de la solicitud** (pasan por `ejecutar`, también en la API): `ofrecer_servicio`, `aceptar_servicio`, `rechazar_servicio`, `vencer_ofrecimiento`, `pedir_cambio_persona`, `ofertar`, `retirar_oferta`, `elegir_oferta`, `cerrar_publicacion`, `pasar_a_rapido`. Mock y API resuelven al leer lo que vence o avanza solo (ofrecimientos, publicaciones, asignación tras pago/casa verificados, visitas de limpiezas fijas).

**Hecho en `http` (4 dic, `feat/api-3c` → `develop`):** modos/ofertas, pedir en 1 toque (preferencias, favoritas, recurrencias), avisos del cliente, día a día del personal y operación del equipo. Ya no hay `METODOS_NO_IMPLEMENTADOS` en `HttpRepository`.

---

## Decisiones de Opus (mandan)

Fuente: `docs/evaluacion-flujos-opus.md`. Plan: `docs/plan-flujos-reales.md`.

| Tema | Decisión |
|---|---|
| Casa | Se registra una vez al crear la cuenta. En cada solicitud solo se elige una casa guardada (o se agrega otra). La solicitud guarda `hogarId` + snapshot de tamaño, no vuelve a pedir dirección. |
| Privacidad | Sin metros cuadrados. Dirección exacta, referencias y acceso: el equipo los ve (queda en bitácora); el proveedor, solo si ya está asignado y desde el día anterior, y se ocultan 2 h después de terminar. Pin del mapa (2A, cambia lo anterior): igual que la dirección exacta; sirve para llegar y para medir la llegada. Sin fotos del interior en el alta. Fotos del servicio: cliente y equipo; se borran a los 30 días si no hay reclamo. Texto legal de privacidad lo redacta FIXO (fuera de alcance). |
| Verificación | No solo PIN. Cinco piezas: quién llega (foto + identidad verificada); llegada con hora, ubicación y foto de fachada; código de 4 dígitos si hay alguien (si no, igual se marca y el cliente recibe «¿No es así?»); ≥3 fotos antes y ≥3 después, tomadas en el momento; 24 h para confirmar o reclamar (si no responde, se confirma solo; al proveedor se le paga al confirmar). Reclamo lo resuelve el equipo con toda la evidencia. Efectivo permitido, con contraste de montos. |
| Login | Tres entradas separadas, un solo mecanismo: teléfono + código de 6 dígitos (vale 10 min, 5 intentos, 3 códigos por teléfono por hora, de un solo uso; sesión de 30 días). Sin contraseña ni PIN. `/ingresar` solo clientes (también desde la landing; si el teléfono no tiene cuenta, sigue el alta: nombre + primera casa). Equipo: `/equipo/entrar`, sin enlace en la landing; el rol sale de la cuenta. Proveedor: `/proveedor/entrar`, solo aprobados y activos. |
| Estado pegado | El borrador y el estado se limpian al cerrar sesión o cambiar de cuenta. **Cambio (30 nov, dueño):** vuelve el selector de rol de la landing original. «Necesito un servicio»: Ingresar (`/ingresar`) y Crear cuenta (`/crear-cuenta`). «Quiero dar servicio»: Ingresar (`/proveedor/entrar`) y Postularme (`/trabaja`). El rol se recuerda solo en la pestaña (`fx-rol`); con sesión, la landing lleva a lo suyo. |
| «Carrito» | No hay carrito de tienda. Hay un resumen fijo **«Tu solicitud»** (columna derecha en escritorio, barra abajo en móvil): casa, servicio, extras, fecha y precio «desde». |
| Landing | **Cambio (30 nov, dueño):** vuelve la landing original de `develop` (historia animada de Don Neto, Equipo, Confianza) más «Qué es Fixer», con los textos corregidos al producto actual. |
| Producto real | Semilla casi vacía: catálogo, 2 del equipo, 3 proveedores aprobados. 0 clientes, 0 solicitudes, 0 postulaciones. Sin «entrar con cuenta de ejemplo». |

Fuera de alcance (anotado, no hecho): pagos con tarjeta reales, SMS/WhatsApp reales, verificación facial, texto legal nuevo.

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

Semilla en `fixer-demo-v3`. Reloj inyectable en el mock (`__FIXER_RELOJ` en `repositorio.ts`), usado por los e2e.

### D · Web cliente — **hecho** (D1 sin commit propio)

| Paso | Estado | Commit |
|---|---|---|
| D1 cuenta + primera casa | Hecho, metido en D3 | (no hay `feat(cliente): cuenta y primera casa en un paso`) — vive en `c8b6701` (`asistente-crear-cuenta`, `formulario-hogar`) |
| D2 Mi hogar | Hecho | `09dcfc2` `feat(cliente): Mi hogar centrado en el próximo servicio` |
| D3 solicitud + «Tu solicitud» | Hecho | `c8b6701` `feat(cliente): solicitud por casa con resumen` |
| D4 seguimiento | Hecho | `69b965e` `feat(cliente): seguimiento con verificación` |
| chore isométrica sin m² | Hecho | `f4b7c0f` |

Rutas viejas `/mi-hogar/propiedad/*` redirigen a `/mi-hogar/casas/*`.  
`detalle-seguimiento.tsx` también muestra «¿Todo bien?» / reclamo si `puede('abrir_disputa')`, no solo si `puede('confirmar_servicio')`.

### E · Web proveedor — **hecho**

| Paso | Commit |
|---|---|
| E1 acceso y lista | `8b2498f` `feat(proveedor): acceso por teléfono y servicios de hoy` |
| E2 llegada, fotos y salida | `9c971f6` `feat(proveedor): llegada, fotos y salida` |
| sesión + lint | `ca014c1` `feat(acceso): sesión de proveedor y ajustes de lint` |

El código mock de 6 dígitos **solo se muestra** si `NEXT_PUBLIC_FIXER_MOCK=1`. `pnpm dev` no lo exporta hoy (sí el e2e).

### F · CRM y landing — **hecho**

| Paso | Estado | Commit |
|---|---|---|
| F1 verificación y reclamos en el panel | Hecho | `20f0c68` |
| F2 landing de 6 secciones | Hecho | `e923a3f` |

Restos cerrados en 1C: `equipo.tsx` y `que-es-fixer.tsx` ya no existen; `AvisoDemo` («Datos de ejemplo») se quitó de la barra del panel y se borró el componente (el diálogo Ingresar ya no lo tenía). El único aviso de prueba que queda es «Modo de prueba» junto al código de 6 dígitos, y solo con `NEXT_PUBLIC_FIXER_MOCK=1`. Se borró `reiniciar-demo.tsx` (y su ícono): en Ajustes está «Borrar datos de prueba».

### G · E2e Playwright — **hecho**

| Paso | Estado |
|---|---|
| G1 infra (config, `test:e2e`, utils, puerto 3455, Chromium 1440 + Pixel 7 390) | Hecho. La ruta fija de Chromium solo se usa si existe (o con `FIXER_E2E_CHROME`); si no, el que instala Playwright. |
| G2 flujos reales | Hecho en 1C (`feat/e2e-verde`). |

Cómo están armados los flujos largos (`e2e/flujo-helpers.ts`, `e2e/utils.ts`):

- **Reloj fijo que sobrevive a recargas.** `fijarReloj` usa `page.clock.setFixedTime` (cambia `Date` en todas las pantallas sin congelar temporizadores) y registra `__FIXER_RELOJ` con `addInitScript` para el mock. Línea de tiempo fija: solicitud el sáb 28 a las 10:00, día anterior dom 29, servicio lun 30 a las 9:00, salida a las 12:30 (mínimo 3 h), ventana vencida el mié 2. No dependen del día en que se corren.
- **Una entrada por cuenta.** Con el reloj fijo, cada teléfono solo puede pedir 3 códigos; los helpers guardan la sesión de cada cuenta y la retoman en vez de pedir otro código.
- **Fotos del momento.** Fixer rechaza fotos que no son de ahora; `subirFotosDelMomento` las crea en el navegador con la hora fijada.
- **Alta sin contraseña** (teléfono → código → nombre → primera casa) y **casa verificada en el panel** antes de asignar.
- **Llegada:** con código de 4 dígitos (escritorio y ventana de 24 h), con QR (móvil) y sin nadie en casa (reclamo). Para el QR, el contenido se arma con los datos del mock en el navegador del cliente y se comprueba que el dibujo en pantalla es exactamente ese QR; la cámara y `BarcodeDetector` del personal se simulan (Chromium de escritorio no trae lector de QR).
- Casillas de privacidad por su nombre accesible real; tarjetas de opción (radio `sr-only`) se tocan por la tarjeta.

---

## Checks (29 nov, rama `feat/e2e-verde`)

| Comando | Resultado |
|---|---|
| `pnpm lint` | Pasa, sin warnings. |
| `pnpm typecheck` | Pasa. |
| `pnpm test` | Pasa. |
| `pnpm build` | Pasa. |
| `pnpm --filter @fixer/web test:e2e` | **27 pasan, 7 saltadas, 0 fallan** (34 en total, ~6 min). |

Saltadas, todas por proyecto y con razón escrita en la prueba:

- `movil-layout` (4) solo corre en `mobile-chrome`: revisa el scroll horizontal a 390 px.
- `estado-landing` «CTA de equipo» no corre en `mobile-chrome`: en móvil el botón principal está en la barra de abajo.
- `cliente-punta-a-punta`: el flujo con código corre en Chromium y la variante con QR en `mobile-chrome`, para no repetir el recorrido completo dos veces en un mismo proyecto (2 saltadas, una por proyecto).

`postulacion` («postulación aprobada…»), `ventana-auto` y `verificacion-sin-cliente` corren en los dos proyectos (antes la postulación se saltaba en móvil; en 390 px también pasa).

## Feedback tuyo vs estado

| Pedido | Estado |
|---|---|
| Casa una vez; en la solicitud solo se elige | Hecho. Alta en 2 pasos (datos + casa). `/solicitar` no pide dirección ni m². |
| Sin metros cuadrados (dato sensible / poco útil) | Hecho en dominio, formularios y contrato. Residuo interno: `anchoPorM2` en la isométrica. |
| Verificar el servicio aunque el cliente no esté | Modelado y pantallas hechas (llegada con/sin código, alerta, fotos, 24 h, reclamos en el CRM). E2e de llegada sin nadie + reclamo **pasa**. |
| Login del equipo aparte, en `/equipo/entrar` | Hecho. `/ingresar` no tiene pestaña de equipo. E2e de acceso **pasa**. |
| CTA/estado de la landing que se quedaba en «Trabaja con Fixer» | Hecho. `/` y `/trabaja` son caminos distintos. E2e de landing **pasa** en escritorio. |
| Carrito | Hecho como resumen «Tu solicitud», no como tienda (decisión de Opus). |
| Landing con buen espaciado, menos carga en una sola vista | Estructura de 6 secciones y `py-24 md:py-32` commiteada. Hay que validarlo a ojo; no hay QA visual formal. |
| Que el flujo sea real, no una demo de ejemplos | Semilla vacía de clientes/solicitudes. Sin avisos «demo» sobrantes. Recorrido de punta a punta **en verde** (con código y con QR). |

---

## Autoservicio del cliente (2 dic, rama `feat/autoservicio-cliente`)

Reglas en `packages/domain` (con pruebas) y valores en `config/politicas.ts` (`FIXO_CONFIG.politicas`), pendientes de Edgar (ver `preguntas-para-edgar.md`, §2.6, §3 y §8):

- **Cancelar** (`solicitud/cancelacion.ts`): `vistaCancelacion` dice antes de confirmar «Sin cargo hasta …» o el cargo (% o monto), cuánto va al personal y cuánto se devuelve. `aplicar('cancelar')` guarda `sinCargoHasta` y `cargo` en la cancelación.
- **Cambiar fecha** (`solicitud/reprogramacion.ts`, acción nueva `reprogramar`): máximo de cambios, horas de anticipación y rango de días. Si la persona asignada choca en la nueva fecha queda libre (`se_libera`, vuelve a `confirmada`); si no, se mantiene. Queda en `solicitud.reprogramaciones` y en la bitácora.
- **Calificar** con etiquetas (`calificacion/calificacion.ts`): `calificacionDe(proveedorId, solicitudes)` es la única fuente del promedio. Calificación baja (umbral configurable) → aviso en el panel hasta registrar la llamada de cierre.
- **Propina** (`pagos/propina.ts`, acción nueva `dar_propina`): sugeridas u otro monto, métodos de la config, una por servicio, se registra para pagarla al personal (`pagadaAlPersonalEn`).
- **Recibo** (`pagos/recibo.ts`): `reciboDe` arma el desglose; `esFactura: false` (FEL pendiente).
- **Avisos** (`avisos/avisos.ts`): `avisosDelCliente` y `avisosDelPersonal` salen de la bitácora; `AVISOS_PARA_ENVIAR` marca los que luego saldrán por WhatsApp o push (el outbox es del backend).

**Contrato nuevo de `FixerRepository`:** `listarAvisos(actor)`, `marcarAvisosLeidos(ids | 'todos', actor)` y `calificacionProveedor(proveedorId)`. Hechos en el mock (`mock/autoservicio.ts`, leídos en `EstadoDemo.avisosLeidos`). En `HttpRepository` los tres son `NO_IMPLEMENTADO`: hace falta una tabla de leídos por actor y un endpoint que use `avisosDelCliente`/`avisosDelPersonal` y `calificacionDe`.

**Pendiente en el servidor:** `reprogramar` y `dar_propina` ya pasan por `aplicar()`, pero la revisión de choques del servidor carga las solicitudes de la persona por la fecha vieja (`s.fecha`); para cambiar de fecha debe cargar también las de la fecha nueva.

---

## Mapa de rutas

### Cliente

| Ruta | Qué es |
|---|---|
| `/` | Landing (cliente) |
| `/ingresar` | Cliente con cuenta: teléfono → código. Si el número no tiene cuenta, lo dice y la crea sin otro código |
| `/crear-cuenta` | Cliente nuevo: teléfono → código → nombre + primera casa. Si ya tenía cuenta, entra a Mi hogar. `/ingresar?modo=crear` redirige aquí |
| `/solicitar` | Pedir limpieza (elige casa) |
| `/mi-hogar` | Casa, próximo servicio, confirmación |
| `/mi-hogar/casas/nueva` · `/mi-hogar/casas/[id]` | Alta / edición de casa |
| `/mi-hogar/propiedad/*` | Redirect a `/mi-hogar/casas/*` |
| `/mi-hogar/servicios/[id]` | Seguimiento con sesión; cambiar fecha, cancelar, calificar y propina |
| `/mi-hogar/servicios/[id]/recibo` | Recibo imprimible (no es factura) |
| `/mi-hogar/historial` | Historial por casa con filtros y recibos |
| `/mi-hogar/avisos` | Centro de avisos del cliente |
| `/mi-hogar/datos` | Mis datos: qué guardamos, para qué, quién lo ve y cuánto tiempo |
| `/s/[token]` | Seguimiento por enlace (sin dirección) |
| `/terminos` · `/privacidad` | Legal |

### Proveedor

| Ruta | Qué es |
|---|---|
| `/trabaja` | Postulación |
| `/proveedor/entrar` | Teléfono + código |
| `/proveedor` | Servicios de hoy / próximos y «Te ofrecemos» |
| `/proveedor/trabajos` | Trabajos cerca («Con ofertas») |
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

### Recorrido (solo modo de prueba)

| Ruta | Qué es |
|---|---|
| `/demo` | «Entrar como…» (Gabriela, Andrea, Lucía, Rosa), guion por escenas con la pantalla real de cada quien, «Todas las pantallas» y «Preguntas para Edgar». Sin modo de prueba, solo aviso y lista. Tabla completa de rutas en el `README.md`. |

---

## Cómo correrlo en local

Node 22+ y pnpm 10.28.1.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # NEXT_PUBLIC_FIXER_MOCK=1 (no se sube)
pnpm dev                                       # http://localhost:3000
# checks
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm --filter @fixer/web test:e2e              # levanta Next en 127.0.0.1:3455
```

Sin `NEXT_PUBLIC_FIXER_MOCK=1`, el código de 6 dígitos no aparece en pantalla en ninguna de las tres entradas (solo se guarda en el mock), así que nadie puede entrar. La primera vez, instala el navegador de las pruebas con `pnpm --filter @fixer/web exec playwright install chromium-headless-shell`. Si `typecheck` falla por `.next/dev/types`, borra `apps/web/.next`. `turbo build` ya toma en cuenta `NEXT_PUBLIC_*` y los `.env*` para no reusar un build con otra configuración.

### Credenciales de la semilla (fase 1, datos en `localStorage`)

Ya no hay contraseña ni PIN. Todas las cuentas entran con teléfono + código; con `NEXT_PUBLIC_FIXER_MOCK=1` el código sale en pantalla («Modo de prueba»).

No hay clientes de ejemplo: en `/ingresar` escribe cualquier teléfono de 8 dígitos y, como no tiene cuenta, sigue el alta (nombre + primera casa).

**Equipo** — `/equipo/entrar`:

- Andrea Ramírez (admin) · `55550201` en mock/demo y, con API HTTP, el valor de `FIXER_ADMIN_TELEFONO` (por defecto también `55550201`)
- Lucía Pérez (agente) · `55550202`

**Proveedores** ya aprobados — `/proveedor/entrar`:

- Rosa Méndez · `55550101`
- Marta Coyoy · `55550102`
- Carmen Xicará · `55550103`
- Ana Tzul · `55550104` (Guatemala y Fraijanes)
- Lidia Choc · `55550105` (Villa Nueva y San Miguel Petapa)
- Julia Ajú · `55550106` (Mixco y San Juan Sacatepéquez; nueva, sin calificaciones)

Si un teléfono pide más de 3 códigos en una hora, hay que esperar (o borrar los datos de prueba en Ajustes).

---

## Siguientes pasos (prioridad)

1. **Ensayo manual del recorrido** con `NEXT_PUBLIC_FIXER_MOCK=1`: crear cuenta + casa → solicitar → equipo cotiza, verifica pago y casa, asigna → personal llega (código, QR desde un teléfono real, sin nadie) → fotos → confirmar o reclamar.
2. **Hora en Guatemala en el servicio del personal:** «Desde 09:00» en `vista-servicio-proveedor.tsx` usa `toLocaleTimeString` con la zona del teléfono; conviene pasarlo a un formato del dominio en hora de Guatemala.
3. **QA visual** de landing (espaciado) y CRM en L, en 390 px y 1440 px. El plan pide un solo `Boton principal` por pantalla: conviene revisarlo a mano.
4. Fase 2 del plan (`docs/superpowers/plans/2026-11-29-producto-real.md`): mapa, «en camino», chat, panel que solicita, PWA.
5. **No push a `main`, no deploy** hasta que lo confirmes.
