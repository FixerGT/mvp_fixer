# Plan — Fixer MVP (prototipo)

## Contexto
FIXO GT (dueño: Edgar Patzán) necesita el MVP de **Fixer**, el servicio que conecta a quien necesita limpieza en casa con personal verificado. El equipo de FIXO cotiza, asigna, da seguimiento y cierra cada servicio.
- Hoy las solicitudes llegan por WhatsApp y fixer.gt es un WordPress (plugin `fixo-portal`, alojado en SiteGround).
- Hay un landing de referencia, `Fixer-landing-v6.html`. Pesa 11.9 MB porque trae 398 fotogramas webp, three.js y las fuentes en base64. La mascota tiene look de IA y fondo opaco, los textos usan voseo y el logo es distinto al oficial.
- **Entrega de mañana:** landing pulido y una demo navegable del flujo de cliente y del CRM con datos simulados.
- El backend real entra en la fase 2. Después viene producción en un VPS endurecido y la app móvil.

**Decisiones ya aprobadas por el usuario**
- Entrega de mañana: landing + demo simulada.
- Backend: TypeScript/Node (Hono + Drizzle + Zod + PostgreSQL).
- Hosting del prototipo: todo serverless. Web y API en Vercel, Postgres en Neon o Supabase, comprobantes y DPI en almacenamiento privado con URLs firmadas.
- Móvil: web mobile-first ahora; app con Expo después, reutilizando `packages/*`.
- Logo: la casa del logo actual, vectorizada en SVG y recoloreada a añil #3B33E6 con destellos sol y coral.
- Don Neto: se rediseña como ilustración SVG animada con fondo transparente (ver la historia más abajo).
- Tratamiento: **tú**. Lenguaje de negocio. Se evitan las palabras "app", "plataforma", "programa", "sistema" y "CRM" en lo que ve el cliente.
- Frontend: **Next.js** (App Router), con carpetas por feature.

## Puntos abiertos y riesgos que voy a señalar (no los decido yo)
1. **El archivo "Propuesta de Proyecto.pdf" es de otro proyecto** (NASA Space Apps, agrícola). Falta tu propuesta real; si llega, la incorporo.
2. **Promesa de "llega en minutos".** El flujo real tiene turnos y la cotización se confirma antes. Propuesta: la animación comprime el tiempo visualmente, pero el texto no promete minutos. Dice, por ejemplo: "Llega el día y turno que elegiste". Hay que confirmarlo con FIXO.
3. **Cuenta bancaria publicada en fixer.gt.** En la demo va una cuenta de ejemplo. Recomiendo mostrarla solo después de confirmar la cotización.
4. **Pendientes de FIXO.** Todos quedan configurables en `packages/domain/src/config/fixo.config.ts` (en la fase 2 pasan a una tabla `configuracion`):
   - tarifario y nombres de servicios;
   - pago antes o después del servicio (`momentoPago`);
   - qué cuenta como cierre (`requisitosCierre`);
   - política de cancelación;
   - datos del personal que se guardan;
   - WhatsApp Business (`whatsapp.modo`);
   - si el cliente tiene cuenta o solo un enlace (`clienteAcceso`: `"enlace" | "cuenta"`; la demo usa enlace privado y el login de WhatsApp queda simulado).

## Arquitectura

**Monorepo** con pnpm workspaces y Turborepo, TypeScript estricto, ESLint, Prettier, Vitest y Playwright.
```
apps/web                   Next.js: landing (SSG) + demo cliente + panel FIXO
  src/app/(marketing)/     /  ·  /terminos  ·  /privacidad
  src/app/(cliente)/       /solicitar  ·  /s/[token] (seguimiento)
  src/app/(panel)/panel/   bandeja · solicitud/[id] · proveedores · bitácora · ajustes
  src/features/<feature>/{components,hooks,model,content}.ts(x)
     landing, solicitud, seguimiento, bandeja, detalle-solicitud, cotizacion,
     asignacion, pagos, cierre, evaluacion, bitacora, whatsapp, auth-demo
  src/shared/{ui,lib,motion}
apps/api                   (fase 2) Hono, monolito modular
  src/modules/<modulo>/{application (casos de uso), infrastructure (Drizzle), http (rutas)}
packages/domain            sin dependencias de framework, reutilizable por Expo
  entidades, máquina de estados, reglas (choques de horario, cancelación), Zod schemas,
  dinero en centavos GTQ, utilidades de hora America/Guatemala, fixo.config.ts
packages/data              interfaz `FixerRepository` + `MockRepository` (demo, localStorage)
                           + `HttpRepository` (fase 2, mismo contrato)
packages/brand             tokens (colores, tipografía, espaciado, motion), logo SVG
packages/config            tsconfig, eslint y prettier compartidos
```
**Clave del diseño:** la demo no se tira. Las reglas del negocio viven en `packages/domain` y se prueban con Vitest. Lo único simulado es el `MockRepository`. En la fase 2 la web cambia a `HttpRepository` sin reescribir pantallas.

**Máquina de estados** (`packages/domain/src/solicitud/estados.ts`):
- Flujo: solicitada → cotizada → confirmada → asignada → en_curso → finalizada → cerrada.
- `cancelada` es posible desde cualquier estado anterior a `en_curso`.
- Cada transición declara qué rol la hace y qué precondiciones exige. Por ejemplo, para cerrar hace falta una llamada de cierre registrada, y para confirmar hace falta una cotización vigente aceptada.

**Reglas de integridad**
- Idempotencia: cada envío lleva un `Idempotency-Key` (UUID generado en el formulario), así que repetirlo devuelve la misma solicitud.
- Choque de horario: no se puede asignar un proveedor con otro servicio que se cruce en la misma fecha y turno.
- La evaluación es única por solicitud.
- Las cotizaciones se guardan como versiones; solo una está vigente.
- La bitácora es de solo agregar y guarda quién, qué, cuándo, antes y después.
- En la demo esas reglas viven en el dominio; en la fase 2 Postgres las refuerza con:
  - restricciones `UNIQUE`;
  - `EXCLUDE USING gist` sobre (proveedor, rango de tiempo), para los choques de horario;
  - transacciones;
  - `bitacora` con `REVOKE UPDATE, DELETE` y escritura dentro de la misma transacción de cada cambio.
- Horas guardadas en UTC y mostradas en America/Guatemala (UTC-6). Montos como enteros en centavos y formato `Q 1,250.00`.

## Fases y ramas
Cada fase va en ramas que salen de `develop`, con un PR hacia `develop`. Al final abro un PR de `develop` a `main` para tu revisión. No despliego nada sin tu aprobación; en la fase 1 solo un *preview* de Vercel, y únicamente si lo autorizas.

### Fase 0 — Base (rama `chore/monorepo-base`)
- Scaffold del monorepo, Next.js, Turborepo y lint, typecheck y test en GitHub Actions.
- `packages/brand`:
  - tokens de la paleta (añil #3B33E6, sol #FFB81C, coral #FF5A47 y sus variantes claras y oscuras, tomadas del v6);
  - fuentes Gabarito, Figtree y Onest con `next/font`, auto-hospedadas y con subconjuntos;
  - logo de la casa en SVG recoloreado, más un loader de marca (la casa se dibuja y el destello hace "clic").
- `packages/domain`: estados, transiciones, reglas, Zod schemas, `fixo.config.ts` y los datos reales de fixer.gt:
  - 17 municipios;
  - zonas 1 a 25 y "sin zona";
  - turnos de mañana (8 a 12) y tarde (12 a 17);
  - tipos de limpieza básica, profunda, de mudanza y recurrente, con precio "desde" configurable y marcado como pendiente.
- Commit de este diseño en `docs/superpowers/specs/2026-11-28-fixer-mvp-design.md`.
- `.gitignore`, `.env.example` (sin secretos) y README con instrucciones de arranque.

### Fase 1 — Entrega de mañana (tres ramas en paralelo, en worktrees)

**1A Landing — `feat/landing` (agente de Diseño)**. Usa las skills `impeccable`, `frontend-design` y `design-skills:ux-writing`. Secciones:
1. Loader de marca.
2. Nav: Ingresar como botón principal y Crear cuenta como secundario.
3. Hero con el selector "Necesito un servicio" / "Ofrezco mi oficio". Cambia el título, el texto y los pasos según el rol.
4. **La historia de Don Neto**, en una escena SVG fijada al scroll con GSAP ScrollTrigger y revelados con máscaras:
   - a alguien se le riega el café;
   - saca el teléfono y se ve la pantalla de Fixer pidiendo una limpieza;
   - el precio queda confirmado;
   - salta el reloj y llega Don Neto (48 años, pañoleta amarilla, chaqueta añil con el logo, guantes coral, cinta de textil guatemalteco);
   - barre y recoge, la casa queda resuelta y la persona califica.
5. "Así funciona": 4 pasos por rol.
6. "Detrás hay un equipo": personas que se aseguran de que el servicio se cumpla. Va en lenguaje de negocio, sin capturas de software.
7. Confianza, con datos reales:
   - 17 municipios;
   - sin efectivo, solo transferencia con comprobante;
   - DPI borrado a los 30 días;
   - personal verificado;
   - contratación de personas de 40 años o más y migrantes retornados.
8. Oficios: Limpieza "Disponible"; Plomería, Electricidad y Albañilería "Pronto". Van como fichas con 3D ligero hecho en CSS y GSAP, **sin three.js**, para ahorrar alrededor de 150 KB.
9. Preguntas frecuentes.
10. CTA final con los botones invertidos (Crear cuenta como principal).
11. Footer con WhatsApp, términos y privacidad.

Reglas de diseño del landing:
- Sin textos pequeños encima de los títulos (eyebrows), sin relleno y sin bloques largos de texto.
- `prefers-reduced-motion` desactiva el scroll fijado y muestra fotogramas estáticos.
- Presupuesto: JS inicial ≤ 200 KB gz, LCP ≤ 2.5 s en móvil 4G, CLS ≈ 0, GSAP cargado en diferido.

**1B Demo cliente — `feat/demo-cliente` (agente de Código A)**
- `/solicitar`: asistente de 3 pasos con todos los datos pedidos.
  - Qué limpieza.
  - Dónde: municipio, zona, dirección y detalles del inmueble.
  - Cuándo y quién: fecha, turno, nombre, teléfono y aceptación del aviso de privacidad.
  - Lleva idempotencia: un doble envío crea una sola solicitud.
- `/s/[token]`: seguimiento con una línea de tiempo de estados, la cotización vigente y el horario.
  - Botones para aceptar la cotización, subir el comprobante (simulado, con vista previa y sin guardar el archivo) y evaluar con 1 a 5 estrellas y comentario, una sola vez.
- Estética de app conocida (tarjetas, pasos, botón fijo abajo), con Onest. Un solo botón principal por pantalla.

**1C Demo panel FIXO — `feat/demo-panel` (agente de Código B)**
- Selector de rol simulado: admin o agente.
- Bandeja ordenada por antigüedad, con filtros por estado y búsqueda.
- Detalle con todo el historial.
- Cotización con versiones.
- Asignación de proveedor: la lista marca los choques de horario y bloquea la asignación.
- Cambios de estado válidos según la máquina de estados.
- Verificación del comprobante: aprobar, o rechazar con motivo obligatorio.
- Llamada de cierre obligatoria (resultado y nota) para poder cerrar.
- Botón de WhatsApp que abre `wa.me` con un mensaje prellenado según el estado (plantillas en `features/whatsapp/plantillas.ts`).
- Vista de bitácora de solo lectura.
- Admin: usuarios y catálogo de servicios.
- Datos semilla realistas con un botón "Reiniciar demo". La etiqueta "Datos de ejemplo" queda siempre visible.

**Agentes de revisión (después de las tres ramas)**
- **Ciberseguridad** (`security-review`): cabeceras y CSP en `next.config`, que no haya secretos ni datos personales en logs o en el bundle, validación con Zod en todas las entradas, sanitización, y manejo de comprobante y DPI en la demo (no persisten).
- **Buenas prácticas** (`code-review`, `vercel:react-best-practices`):
  - estructura por features;
  - accesibilidad con axe y `accessibility-audit`, revisando teclado, contraste, foco y etiquetas;
  - Lighthouse en móvil y rendimiento.
- Cada hallazgo se corrige en la misma rama antes del PR.

**Orquestación**
- Fase 0: yo, en secuencia, porque todo depende de ella.
- Fase 1: 3 agentes de implementación en paralelo, cada uno en su worktree.
- Luego 2 agentes de revisión.
- Total ≤ 6 subagentes, siguiendo `superpowers:subagent-driven-development`.
- Cada agente recibe:
  - su rama;
  - las rutas de `packages/*` que debe reutilizar;
  - las reglas de copy (tú, lenguaje de negocio, sin "app" ni "plataforma");
  - el presupuesto de rendimiento;
  - la definición de terminado (tests y capturas en 375, 768 y 1440 px).

### Fase 2 — Backend real (después de la entrega; plan detallado aparte)
- `apps/api` con Hono, Drizzle y Neon o Supabase Postgres:
  - tablas `solicitudes`, `cotizaciones` (versionadas), `asignaciones` (EXCLUDE gist), `pagos` y `comprobantes`, `evaluaciones` (UNIQUE), `llamadas_cierre`, `bitacora` (append-only), `usuarios_internos`, `proveedores`, `catalogo_servicios`, `idempotency_keys` y `configuracion`.
- Autenticación interna por sesión con cookie httpOnly y roles admin y agente. El cliente entra con un enlace firmado.
- Almacenamiento privado con URLs firmadas de corta duración.
- Purga automática del DPI a los 30 días con Vercel Cron, registrada en la bitácora.
- Rate limiting en la solicitud pública, Turnstile o BotID, y logs estructurados sin datos personales.
- La web cambia a `HttpRepository`.

### Fase 3 — Producción y crecimiento (fuera de este plan)
- VPS con Docker Compose (API, Postgres y Caddy), firewall, respaldos cifrados, monitoreo y WAF.
- Conexión prevista para una pasarela de pagos.
- App con Expo reutilizando `domain`, `data` y `brand`.
- Notificaciones de WhatsApp Business.

## Verificación
- `pnpm turbo lint typecheck test`. Vitest cubre en `packages/domain`:
  - todas las transiciones válidas e inválidas;
  - la cancelación solo antes de `en_curso`;
  - el choque de horario;
  - la idempotencia;
  - la evaluación única;
  - el cierre sin llamada (rechazado);
  - el versionado de cotizaciones;
  - el formato de Q y de la hora de Guatemala.
- Playwright E2E del recorrido completo en la demo: solicitar (doble clic, una sola solicitud) → cotizar en el panel → aceptar → subir comprobante → verificar → asignar (con choque bloqueado) → en curso → finalizar → llamada → cerrar → evaluar. La bitácora debe mostrar cada paso.
- Navegador (chrome-devtools MCP):
  - Lighthouse móvil ≥ 90 en Rendimiento, Accesibilidad y Buenas prácticas;
  - capturas en 375, 768 y 1440 px;
  - comprobación de `prefers-reduced-motion` emulado;
  - consola sin errores.
- Revisión de copy: buscar "app", "plataforma", "programa", voseo y eyebrows en `features/landing/content`.
- `pnpm build` de `apps/web` sin advertencias. El preview en Vercel se hace solo con tu aprobación.
