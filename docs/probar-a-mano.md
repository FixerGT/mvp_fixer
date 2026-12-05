# Probar Fixer a mano

## Arrancar

**Con API (piloto):**

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local
# NEXT_PUBLIC_FIXER_MOCK=1
# NEXT_PUBLIC_FIXER_DATOS=http
# NEXT_PUBLIC_FIXER_API_URL=http://localhost:3510
cp apps/api/.env.example apps/api/.env
# FIXER_CODIGO_EN_PANTALLA=1
# FIXER_TELEFONOS_PRUEBA=5555*
pnpm dev:http                                  # web :3000 + API :3510
```

**Solo mock (datos en el navegador):**

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # NEXT_PUBLIC_FIXER_MOCK=1 y DATOS=mock
pnpm dev                                       # http://localhost:3000
```

En mock, para empezar de cero borra los datos del sitio (DevTools → Application → Clear site data) o usa una ventana privada. En http, reinicia la API o borra `apps/api/.pglite` y vuelve a arrancar (migra y siembra sola). Para ver dos papeles a la vez (cliente y personal), usa dos navegadores o un perfil privado.

## Cuentas de prueba

Entras con el teléfono y el código de 6 dígitos que aparece en pantalla.

| Papel | Dónde entra | Teléfono | Qué tiene |
| --- | --- | --- | --- |
| Equipo (admin) | `/equipo/entrar` | 5555 0201 · Andrea | Todo el panel y Ajustes |
| Equipo (agente) | `/equipo/entrar` | 5555 0202 · Lucía | Panel sin Ajustes |
| Personal | `/proveedor/entrar` | 5555 0101 · Rosa | Mixco y Guatemala, lunes a sábado |
| Personal | `/proveedor/entrar` | 5555 0103 · Carmen | Guatemala y Santa Catarina Pinula |
| Personal | `/proveedor/entrar` | 5555 0106 · Julia | Solo Mixco: mañanas de martes a viernes y sábado completo. Sin calificaciones |
| Personal | `/proveedor/entrar` | 5555 0105 · Lidia | En pausa: no recibe trabajos |
| Cliente | `/crear-cuenta` | Cualquier 8 dígitos | Lo creas tú |

## Recorridos

### 1. Cliente pide (`/crear-cuenta` → `/solicitar`)
1. Crea la cuenta y registra tu casa.
2. Pide una limpieza. Elige el modo:
   - **«Fixer elige»** (con favorita, si ya tienes);
   - **«Con ofertas»**, con un precio sugerido.
3. En `/mi-hogar` prueba:
   - **Repetir la última**;
   - **limpieza de siempre** por casa;
   - **limpieza fija** (cada semana o cada 15 días).

### 2. Equipo atiende (`/panel`)
1. **Bandeja:** abre la solicitud, cotízala y verifica el pago y la casa.
2. **Asignar** de una de estas formas:
   - La persona sugerida ya viene elegida, con sus motivos («Trabaja en Mixco», «4.8 ★»…).
   - En «Fixer elige», **Ofrecer** se lo manda a la persona, que acepta o rechaza.
3. **Calendario** (`/panel/calendario`):
   - quién trabaja cada turno;
   - lo que falta por asignar, que se asigna desde ahí;
   - reasignar con ⇄.
4. **Clientes** (`/panel/clientes`): busca y abre la ficha (historial, gasto, reclamos, favoritas).
5. **Reportes** (`/panel/reportes`): por día, semana o mes.
6. **Acciones rápidas, en escritorio:**
   - casillas en la bandeja para asignar varias a sus sugeridas;
   - `?` muestra los atajos: `J`/`K` para moverte, `A` para asignar, `P` para el pago, `R` para reenviar el aviso, `F` para la ficha y `L` para llamar.

### 3. Personal trabaja (`/proveedor`)
1. **Inicio:** lo pendiente por responder, con su plazo, y lo que sigue hoy.
2. **Disponibilidad:** días, turnos, municipios, días libres y **Pausar trabajos**. En pausa ya no te ofrecen nada.
3. **Trabajos cerca:** limpiezas «Con ofertas» de tus zonas; mandas tu precio.
4. **Servicio del día:**
   - «Voy en camino»;
   - llegada con QR o código;
   - fotos antes y después;
   - salida.
5. **Agenda**, **Ganancias** y **Calificaciones**.

### 4. Cliente cierra (`/mi-hogar/servicios/[id]`)
1. Durante el servicio:
   - ve quién llega y dónde viene;
   - chatea;
   - le da el código o el QR al personal.
2. Al terminar, confirma o reclama, y califica con etiquetas y propina.
3. **Cambia la fecha** o **cancela**, según la política: gratis hasta 24 h antes.
4. **Recibo**, **Historial** y **Avisos**.

## Contra la API real (modo http)

Arranca con `pnpm dev:http` (arriba). El recorrido de cliente, personal y equipo es el mismo que en mock: modos, ofertas, pedir en 1 toque, día a día del personal y operación del equipo ya van por la API.

Comprueba que la API responde: `http://localhost:3510/v1/salud` debe devolver `{"ok":true,...}`.

## Qué todavía no está

- **WhatsApp / SMS reales:** el código sale en pantalla en modo de prueba; los avisos quedan en la bandeja de Bitácora hasta tener la cuenta oficial.
- **Push VAPID** y **pagos con tarjeta / FEL**.
- **Valores del negocio:** comisiones, políticas, pesos de la asignación y otros son propuestas configurables en `packages/domain/src/config/fixo.config.ts`. Las preguntas están en `docs/preguntas-para-edgar.md`.
- **Deploy del piloto en la nube** (Postgres + orígenes + `FIXER_PEPPER`): ver «Salida a la nube» en el README.
