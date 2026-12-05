# Plan — De la demo al producto real

Fecha: 2026-11-29 · Rama base: `feat/producto-real` (sale de `feat/flujos-reales`)

## Decisiones (aprobadas por el usuario el 2026-11-29)

- **Base:** `feat/flujos-reales`. Se le trae lo de la PR #9: código por teléfono, QR, verificación de dirección, "Mis datos" y `/demo`.
- **Backend:** Postgres alojado gratis + API propia (Hono + Drizzle + Zod) en Vercel. Archivos en almacenamiento compatible con S3. Todo portable a un VPS.
- **Chat:** dentro de Fixer, sin intercambiar números. Abre al asignar y cierra 24 h después del servicio. WhatsApp queda solo para los avisos de Fixer.
- **Mapa:** MapLibre con mapas abiertos. Se presenta a Edgar como propuesta. Al personal le sirve para llegar.
- **Video:** primero se prepara y se graba al final, cuando el flujo esté completo.

## Fase 1 — Unir lo mejor de las dos ramas (mock, en paralelo)

### 1A · Acceso único por teléfono + código

Las entradas siguen separadas: `/ingresar`, `/proveedor/entrar` y `/equipo/entrar`.

- **Cliente:** deja de usar contraseña. Crear la cuenta pide teléfono, código, nombre y primera casa.
- **Equipo:** deja de usar el PIN `1234`. Entra con teléfono + código y su rol.
- **Reglas del código** (las de la PR #9): 6 dígitos, válido 10 min, 5 intentos, 3 códigos por hora, sesión de 30 días.
- **Mis datos** en `/mi-hogar/datos`, a partir de `INVENTARIO_DATOS`.

### 1B · Verificación de llegada y dirección

- **QR:** se agrega sobre el código de 4 dígitos que ya existe. El cliente muestra el QR y el personal lo escanea; si la cámara falla, se dicta el código.
- **Se conservan** la ubicación, la foto de la fachada, la llegada sin cliente y las 24 h.
- **Verificación de la casa:** una sola vez, por llamada, foto o servicio anterior. Con esto activo (es configurable), no se asigna personal a una casa sin verificar.
- **Secretos:** el equipo nunca ve el QR ni el código, y la bitácora no los guarda.

### 1C · Pruebas de punta a punta y pendientes

- Poner en verde las pruebas largas de navegador. Son 4 flujos:
  - cliente punta a punta;
  - postulación → proveedor;
  - ventana de 24 h;
  - llegada sin cliente con reclamo.
- Cerrar los pendientes que anota `docs/estado-actual.md`:
  - borrar los componentes que ya no se usan;
  - quitar los avisos de demostración que sobran;
  - agregar `.env.example` con `NEXT_PUBLIC_FIXER_MOCK`;
  - actualizar el README.

**Orden:** 1A y 1B en paralelo (archivos distintos). 1C al final, sobre lo ya integrado.

## Fase 2 — Lo que falta del producto (mock primero, contrato estable)

### 2A · Mapa (MapLibre + mapas abiertos)

- La casa se elige con un pin, además de la dirección y las referencias.
- La vista se puede inclinar, con edificios en 3D donde haya datos.
- El personal tiene un botón "Abrir en Waze o Google Maps".
- La ubicación se guarda en la casa. Quién la ve y cuándo sigue la regla de privacidad de la casa.
- Sin clave de mapas, se usan los estilos de demostración de MapLibre. Con clave, se cambia por variable de entorno.

### 2B · "Voy en camino" y tiempo de llegada

- Nuevo estado del personal: "en camino".
- Su ubicación se comparte solo hasta que llega y no se guarda historial.
- El tiempo estimado sale de un servicio de rutas abierto (OSRM u OpenRouteService). Si falla, se usa la distancia en línea recta.
- El cliente ve el mapa con el punto y "llega en ~12 min".

### 2C · Chat dentro de Fixer

- Lo usan el cliente y la persona asignada.
- Se abre al asignar y se cierra 24 h después del servicio.
- No muestra teléfonos.
- El equipo lo ve en el detalle y en los reclamos.
- Por ahora se actualiza con consultas periódicas; en la fase 3, en tiempo real.

### 2D · Más funciones

- **Panel que también solicita:** el equipo crea una solicitud a nombre de un cliente que llamó. Busca o crea al cliente, elige la casa y elige el servicio.
- **PWA instalable:** manifest, íconos y una pantalla sin conexión. Las notificaciones push quedan preparadas, sin envío real.
- **Revisión mobile first** de todas las pantallas a 360/390/768/1440 px: un solo botón principal, áreas táctiles de 44 px y foco visible.

## Fase 3 — Backend real

- **API:** `apps/api`, con Hono + Drizzle + Zod en funciones de Vercel. Implementa el mismo `FixerRepository` (`HttpRepository`). Las pantallas no cambian; se elige `mock` o `http` por variable de entorno.
- **Base de datos:**
  - Postgres en Neon o Supabase, usado solo como Postgres;
  - migraciones versionadas;
  - semilla mínima: catálogo, equipo y personal de prueba.
- **Acceso:**
  - el código se guarda solo como hash;
  - la sesión va en una cookie httpOnly;
  - límites de intentos en el servidor;
  - en el piloto, el código se muestra en pantalla solo a teléfonos de prueba;
  - en producción va por WhatsApp o SMS, con presupuesto aprobado.
- **Archivos:** fotos y comprobantes en almacenamiento compatible con S3, con enlaces que vencen.
- **Reglas:** se reusan las mismas funciones de `packages/domain` en el servidor (`aplicar()` y `puede()`).
- **Bitácora:** solo se agregan eventos. La base de datos no permite editarlos ni borrarlos.
- **Chat y "en camino":** en tiempo real cuando haga falta (SSE o un servicio administrado). Al inicio basta con consultas periódicas.
- **Costo y salida a VPS:** gratis en el piloto. Para pasar a un VPS se exporta la base, se cambian las variables y se despliega la API como servicio Node. No se reescribe código.

**Nada se publica sin tu aprobación.**

## Fase 4 — Recorrido, preguntas y video

- **`/demo` sobre las rutas nuevas:** cliente, equipo y personal, con atajos.
- **`docs/preguntas-para-edgar.md`:** listo para la reunión.
- **Video:**
  - guion por escena;
  - grabación automática de `/demo` con Playwright a 1920×1080;
  - voz con ElevenLabs (la clave en `ELEVENLABS_API_KEY`, nunca en el repo);
  - montaje y subtítulos con ffmpeg.
  - Se graba solo cuando el usuario lo pida.

## Cómo se trabaja

- Ramas con PR hacia `feat/producto-real`. Al final, una PR de integración hacia `develop` que revisa el usuario.
- Antes de cada PR: lint, typecheck, test y build en verde. Las pruebas largas de navegador, desde la fase 1C.
- Sin despliegues ni secretos en el repo.

## Fase 5 — Producto completo (aprobada el 2026-12-01)

Pedido del usuario: dejar todo terminado, con más funciones, procesos ágiles, diseño propio para cada dispositivo, buen rendimiento y código ordenado. WhatsApp queda simulado (bandeja de salida) hasta que Edgar tenga la cuenta oficial.

**Modelo de asignación** (visión de Edgar: "como InDrive pero para oficios"). Hay dos modos configurables y Edgar decide cuál es el predeterminado:

- **Rápido:** Fixer asigna. Hay persona favorita y la persona asignada acepta o rechaza.
- **Ofertas:** el cliente publica, el personal cercano oferta y el cliente elige.

**Tandas**, para que los agentes no se pisen:

1. **Tanda 1**
   - **Backend 3B:** todo el contrato en la API, archivos en S3 compatible con enlaces que vencen, tiempo real (SSE), bandeja de salida de avisos y e2e en modo http.
   - **Modos rápido y ofertas, y pedir en 1 toque:**
     - preferida por casa;
     - repetir la última;
     - recurrente;
     - favorita.
   - **Autoservicio del cliente:** reprogramar, cancelar con política, calificar con propina, historial con recibos y centro de avisos.
2. **Tanda 2**
   - **Personal:** disponibilidad y zonas, aceptar o rechazar, ganancias, calificaciones y agenda.
   - **Equipo:** asignación sugerida, calendario de despacho, ficha del cliente, reportes y acciones rápidas.
3. **Tanda 3**
   - **API 3C:** lo nuevo de las tandas 1 y 2.
   - **Diseño por dispositivo:**
     - teléfono con barra inferior;
     - tableta con riel;
     - escritorio con barra lateral y varias columnas;
     - instalable como aplicación.
   - **Rendimiento:** presupuesto de LCP y peso de CSS y JS, medido en cada PR.
   - **Arquitectura:** límites entre capas verificados por lint y limpieza de código muerto.
4. **Tanda 4**
   - Revisión completa en 360, 390, 768, 1024 y 1440 px.
   - `/demo` y el guion del video al día.
   - PR de integración hacia `develop`.
