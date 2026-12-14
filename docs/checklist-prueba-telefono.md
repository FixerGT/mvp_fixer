# Checklist para probar Fixer desde tu teléfono

Marca cada casilla con `[x]` si funciona. Si algo falla, anótalo en **Informe de correcciones** (al final) y pásamelo.

## 0. Antes de empezar

- Tu teléfono y la computadora deben estar en Tailscale.
- Abre en el teléfono: **http://100.77.176.12:3000**
- La API corre en `http://100.77.176.12:3510` (no hace falta abrirla).
- El código de 6 dígitos **sale en pantalla** (es de pruebas): no llega SMS ni WhatsApp.
- Datos de muestra: personal Rosa, Carmen, Julia y Lidia ya existen. Los clientes los creas tú.
- Para empezar de cero, avísame y reinicio la base.
- Un hallazgo bueno dice: **dónde estabas, qué hiciste, qué esperabas y qué pasó**. Una captura ayuda.

### Cuentas

| Papel | Entra en | Teléfono |
| --- | --- | --- |
| Equipo (admin) | `/equipo/entrar` | el de `FIXER_ADMIN_TELEFONO` en `apps/api/.env` |
| Equipo (agente) | `/equipo/entrar` | 5555 0202 (Lucía) |
| Personal | `/proveedor/entrar` | 5555 0101 (Rosa, Mixco y Guatemala) |
| Personal | `/proveedor/entrar` | 5555 0103 (Carmen) |
| Personal | `/proveedor/entrar` | 5555 0105 (Lidia, en pausa) |
| Cliente | `/crear-cuenta` | cualquier número de 8 dígitos que no sea de las cuentas de arriba |

Para ver dos papeles a la vez usa una pestaña privada o el navegador de la computadora.

---

## 1. Sitio público (sin entrar)

Abre cada página en el teléfono. Para cada una revisa: se lee bien, no hay texto cortado, los botones se alcanzan con el pulgar y no hay nada en inglés.

- [ ] `/` Inicio: el título se entiende, hay **un solo botón principal**, se ve bien sin scroll horizontal.
- [ ] `/precios`: los 3 paquetes con precio, patio y mascotas aparte, domingo con su tarifa.
- [ ] `/preguntas`: las preguntas se abren y cierran con el dedo.
- [ ] `/garantia`: dice qué cubre y los plazos.
- [ ] `/politicas`: cancelación, retracto y sin acceso, escritos claro.
- [ ] `/cobertura`: elegir un municipio no cubierto y anotarse a la lista de espera.
- [ ] `/nosotros`
- [ ] `/terminos` y `/privacidad`: se leen completos. Anota los textos que dicen «Pendiente de confirmar».
- [ ] Ninguna página dice «app», «plataforma», «sistema» ni «CRM» y todo trata de **tú** (nunca «vos»).
- [ ] Una dirección que no existe (por ejemplo `/nada`) muestra una página de error amable.

## 2. Cliente pide una limpieza

### 2.1 Crear la cuenta (`/crear-cuenta`)
- [ ] Escribes el teléfono, el código sale en pantalla, lo escribes y sigues.
- [ ] Registras tu casa: zona, dirección, niveles, mascotas, patio. Los mensajes de error dicen qué corregir.
- [ ] Un teléfono con menos de 8 dígitos da un error claro.
- [ ] Un código equivocado da error claro y no te saca de la pantalla.

### 2.2 Pedir (`/solicitar`)
- [ ] Elegir el paquete (Cocina y baños, Express, Esencial). El **total se actualiza en vivo**.
- [ ] Sumar patio y mascotas: el total cambia.
- [ ] Elegir un **domingo**: se ve la tarifa de domingo y el aviso de 48 h.
- [ ] Elegir **hoy o una fecha pasada**: no deja.
- [ ] Casa de **dos niveles**: solo deja Esencial y avisa que se revisa.
- [ ] Esencial: elegir 1 persona o 2 personas.
- [ ] El método de pago es **solo tarjeta**; no aparece transferencia ni efectivo.
- [ ] Hay **un solo botón principal** en cada paso y se puede volver atrás sin perder lo escrito.
- [ ] Tocar «Pedir» dos veces seguidas crea **una sola** solicitud.
- [ ] Una zona que no cubrimos avisa y ofrece la lista de espera.

### 2.3 Seguimiento (`/s/...` o `/mi-hogar`)
- [ ] Ves el estado, el monto y qué sigue, en palabras sencillas.
- [ ] Hay un botón al **enlace de pago** cuando el equipo lo manda.
- [ ] Puedes usar saldo a favor si lo tienes.
- [ ] Ves la factura cuando está lista.

### 2.4 Cancelar y cambiar fecha
- [ ] Cancelar con más de 24 h: se ven los montos exactos y eliges **reembolso o crédito**.
- [ ] Cancelar el mismo día o muy cerca: se ve el cargo del 25 % **antes** de confirmar.
- [ ] Cambiar la fecha: respeta la política (uno gratis de última hora).

### 2.5 Durante y después del servicio
- [ ] Ves quién llega, su foto y el mapa «en camino».
- [ ] El chat con el personal funciona y se lee bien en el teléfono.
- [ ] Le das el código o QR de llegada al personal.
- [ ] Al terminar: confirmas o reclamas, calificas con estrellas y etiquetas, y dejas propina **solo con tarjeta**.
- [ ] Repaso, daño y pérdida con fotos (dentro de 48 h) se pueden reportar.
- [ ] El recibo muestra las líneas del servicio con sus montos.

### 2.6 Mi hogar
- [ ] **Repetir la última** limpieza.
- [ ] **Limpieza de siempre** y **limpieza fija** (cada semana o cada 15 días).
- [ ] `/mi-hogar/saldo`: saldo a favor, datos de factura (NIT) y quejas.
- [ ] **Descargar mis datos** y **Borrar mi cuenta** (pide confirmación y avisa qué pasa).

## 3. Equipo atiende (`/equipo/entrar` → `/panel`)

### 3.1 Segundo paso (importante, es nuevo)
Está **obligatorio**, así que el primer ingreso lo exige.
- [ ] Al entrar con el teléfono ves la pantalla **«Activa tu segundo paso»**, no el panel.
- [ ] Se explica en pocas palabras y lo entiendes sin ayuda.
- [ ] «Abrir en mi autenticador» abre tu app (Google Authenticator, Authy, etc.) o puedes copiar la clave.
- [ ] Un código equivocado dice qué pasó y deja intentar de nuevo.
- [ ] Con el código bueno, el panel se abre sin volver a entrar.
- [ ] Sales y vuelves a entrar: ahora pide **el código del teléfono y el del autenticador**.
- [ ] Si usas el mismo código dos veces seguidas, el segundo no entra.

### 3.2 Bandeja y detalle
- [ ] La bandeja lista las solicitudes, la nueva aparece arriba, se puede filtrar y buscar.
- [ ] Abrir una solicitud: ves cliente, casa, servicio, monto e historial.
- [ ] **Pegar el enlace de pago** → el cliente lo ve. **Marcar pagado**.
- [ ] **Asignar**: la persona sugerida trae sus motivos; si hay choque de horario, lo dice y no deja.
- [ ] **Reembolsar** y **emitir factura**.
- [ ] Todas las acciones disponibles son las que corresponden al estado (no aparecen botones de más).

### 3.3 Calendario, clientes, reportes
- [ ] `/panel/calendario`: quién trabaja cada turno y lo que falta por asignar.
- [ ] `/panel/clientes`: buscar y abrir una ficha.
- [ ] `/panel/reportes`: por día, semana y mes; el scroll horizontal funciona.

### 3.4 Gestión del negocio
- [ ] `/panel/tarifario`: ver precios y cambiarlos (queda en la bitácora).
- [ ] `/panel/cobertura`: municipios y zonas.
- [ ] `/panel/quejas`, `/panel/facturas`, `/panel/liquidaciones`.
- [ ] `/panel/postulaciones`: la lista de verificación tiene 7 puntos; **sin los 7 no deja aprobar**.
- [ ] `/panel/bitacora`: se ve quién hizo qué y cuándo.
- [ ] `/panel/conversaciones`: se ve vacía (WhatsApp no está conectado); no debe mostrar errores.
- [ ] **Agente (Lucía)**: no ve Ajustes. **Admin**: sí.

## 4. Personal trabaja (`/proveedor/entrar`)

- [ ] **Inicio**: lo pendiente por responder con su plazo y lo de hoy.
- [ ] Rosa recibe una oferta de servicio: **acepta** y **rechaza** funcionan.
- [ ] **Disponibilidad**: días, turnos y municipios; **Pausar trabajos** (con Lidia en pausa no llega nada).
- [ ] **Servicio del día**: «Voy en camino», llegada con código o QR, fotos antes y después, salida.
- [ ] Avisar retraso, «nadie abre», riesgo y retirarse por seguridad.
- [ ] **Agenda**, **Ganancias** y **Mis liquidaciones**.
- [ ] El mapa «en camino» y el GPS piden permiso y no se rompen si lo niegas.

## 5. Postulación del personal

- [ ] El formulario de postulación se completa desde el teléfono (foto del DPI, datos, zonas).
- [ ] Al enviarla, la persona ve que quedó recibida y qué sigue.
- [ ] En el panel aparece en Postulaciones.

## 6. Seguridad y comportamiento (lo que alguien malintencionado probaría)

- [ ] Sin entrar, abrir `/panel` te manda a entrar. Lo mismo con `/proveedor` y `/mi-hogar`.
- [ ] Un cliente no puede ver el servicio de otro cliente (cambia el enlace/ID y debe dar «no encontrada»).
- [ ] Cinco códigos equivocados seguidos te frenan con un mensaje claro.
- [ ] Pedir muchos códigos seguidos te frena con un mensaje claro.
- [ ] Después de un rato sin usarlo, la sesión se cierra y te manda a entrar de nuevo.
- [ ] Salir de la sesión **de verdad** cierra: al volver atrás no ves datos.
- [ ] En ningún lado aparecen códigos, claves o datos de otras personas que no te tocan.

## 7. Intuitivo y cómodo (tu criterio manda)

Para cada pantalla, pregúntate esto y anota solo si la respuesta es **no**:

- [ ] ¿Se entiende qué hacer sin leer mucho?
- [ ] ¿Hay un solo botón principal y se ve cuál es?
- [ ] ¿Los botones y campos son cómodos con el pulgar (no muy pequeños ni pegados)?
- [ ] ¿El teclado correcto aparece (números para teléfono y códigos)?
- [ ] ¿Los mensajes de error dicen **qué corregir**, no solo «error»?
- [ ] ¿Cargando… se nota cuando algo tarda?
- [ ] ¿Se lee bien al sol / con brillo bajo (contraste)?
- [ ] ¿Algo se corta, se encima o aparece detrás del teclado?
- [ ] ¿Girar el teléfono rompe algo?
- [ ] ¿Las palabras son de negocio, sin tecnicismos?

---

## Informe de correcciones

Copia esta tabla, llénala y pásamela. Una fila por hallazgo.

| # | Dónde (pantalla / ruta) | Quién (cliente, equipo, personal) | Qué hice | Qué esperaba | Qué pasó | Gravedad |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | Bloquea / Molesta / Detalle |
| 2 | | | | | | |

**Gravedad**
- **Bloquea:** no puedes seguir o se pierden datos o dinero.
- **Molesta:** funciona, pero confunde o es incómodo.
- **Detalle:** texto, color, espacio.

### Resumen para cerrar
- Lo que funcionó bien:
- Lo que más confundió:
- ¿Lo usarías tal cual para el primer cliente real? Sí / No. ¿Por qué?
