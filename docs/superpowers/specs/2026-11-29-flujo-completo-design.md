# Flujo completo con datos de demo — diseño

Fecha: 2026-11-29 · Rama base: `feat/flujo-completo` (sale de `develop`)

## Objetivo

Que Edgar vea el servicio completo, de punta a punta y con datos de ejemplo, desde tres lados: el cliente, el equipo de Fixer y la persona que hace el servicio. Las reglas del negocio las define Edgar. Aquí solo se proponen opciones de plataforma, que quedan configurables en `FIXO_CONFIG`. El detalle está en [decisiones para Edgar](../../decisiones-para-edgar.md).

## Lo que ya está (reglas y datos, en esta rama)

### Dominio (`packages/domain`)

- **Cliente con cuenta** (`cliente/tipos.ts`, `cliente/esquemas.ts`):
  - entra con teléfono y un código de 6 dígitos, sin contraseña;
  - el código vale 10 min, admite 5 intentos y se pueden pedir 3 por hora;
  - la sesión dura 30 días;
  - tiene varias direcciones guardadas, cada una con alias ("Casa", "Casa de mamá"…);
  - quitar una dirección no la borra: queda inactiva y el historial la conserva.
- **Verificación de dirección** (`verificar_direccion`):
  - la hace el equipo por llamada, con una foto por WhatsApp o por un servicio anterior;
  - con `exigirDireccionVerificada`, no se asigna personal a una dirección sin verificar;
  - si el cliente edita el lugar (municipio, zona o dirección), la verificación se pierde.
- **Llegada con QR y PIN de respaldo** (`registrar_llegada`, `solicitud/llegada.ts`):
  - al asignar se generan un QR (`FIXER:FX-0001:<token de 32 hex>`) y un PIN de 4 dígitos; si se reasigna, se generan otros;
  - el cliente muestra el QR (o dicta el PIN) y la persona asignada lo escanea o lo escribe. Eso prueba tres cosas a la vez: que llegó, que es la persona asignada (solo ella puede registrar) y que el cliente estaba;
  - el código solo sirve el día del servicio (`FUERA_DE_FECHA`);
  - tras 5 intentos fallidos se bloquea (`LLEGADA_BLOQUEADA`). Los fallos quedan guardados y en la bitácora (`ErrorRegla.persistir`).
- **Llegada a mano** (`registrar_llegada_manual`): la registra el equipo, con motivo obligatorio, cuando el cliente no puede mostrar el código. Se puede apagar en la configuración.
- **Actor `personal`**: solo registra la llegada y finaliza, y solo en sus servicios. `vistaParaPersonal()` le muestra el nombre de pila del cliente, sin teléfono, sin montos y sin códigos.
- **Secretos fuera de la vista del equipo**:
  - `sinSecretos()` enmascara el QR y el PIN en la bitácora y en todas las lecturas;
  - si el equipo viera el PIN, podría marcar una llegada sin que el cliente estuviera.
- **Tamaño de la casa por rangos** (opcional, `TAMANOS`): no se piden m² exactos (ver decisiones).
- **Inventario de datos** (`privacidad/inventario.ts`): qué guardamos, para qué, quién lo ve, dónde y por cuánto tiempo. Sale en "Mis datos".

### Datos (`packages/data`)

- `FixerRepository` suma estas operaciones:
  - acceso: `solicitarCodigo`, `verificarCodigo`, `clienteDeSesion`, `cerrarSesion`, `actualizarNombre`;
  - direcciones: `guardarDireccion`, `quitarDireccion`, `misSolicitudes`;
  - cliente: `ejecutarPorToken`, `codigosDeLlegada`;
  - equipo: `listarClientes`, `obtenerCliente`;
  - personal: `serviciosDePersonal`, `ejecutarComoPersonal`.
- `crearSolicitud(input, sesion?)`: con sesión, el lugar sale de la dirección guardada y la solicitud hereda su verificación. El teléfono es siempre el de la cuenta.
- Verificar la dirección en una solicitud también la deja verificada en la cuenta del cliente.
- Semilla v2:
  - 10 clientes; Gabriela Castillo (`4123 0011`) tiene tres direcciones;
  - llegadas con QR (FX-0001), con PIN (FX-0002) y a mano (FX-0003);
  - FX-0011: Rosa llega **hoy** a la casa de la mamá de Gabriela. Es el recorrido de la demo;
  - FX-0006 frente a FX-0004 sigue siendo el choque de horario.

## Lo que falta (pantallas, en tres ramas en paralelo)

### A · Cliente (`feat/cliente-cuenta`)

- `/entrar`: teléfono, luego el código. En la demo, el código se muestra en pantalla con una nota clara. Si la cuenta es nueva, pide el nombre.
- `/mi`: Mis solicitudes, Mis direcciones (agregar, editar, quitar; se ve si está verificada) y Mis datos (el `INVENTARIO_DATOS` y `DATOS_QUE_NO_PEDIMOS`).
- `/solicitar` con cuenta:
  - eliges una dirección guardada o agregas una nueva, con la opción "Guardar en mis direcciones";
  - el tamaño es opcional y explica para qué se usa.
- `/s/[token]`: foto o inicial y nombre de pila de la persona asignada. El día del servicio se ven el QR grande y el PIN. Luego se ve el estado de la llegada ("Rosa llegó a las 8:07, confirmado con tu QR").

### B · Personal y panel (`feat/personal-panel`)

- `/personal`, para móvil:
  - en la demo eliges quién eres;
  - se ven los servicios de hoy y los próximos;
  - "Llegué" abre la cámara (BarcodeDetector) con el PIN como respaldo;
  - después, "Terminé".
- En el panel:
  - el detalle muestra al cliente con sus direcciones y si están verificadas;
  - "Verificar dirección" (método y nota);
  - el estado de la llegada (método, hora, intentos, bloqueo);
  - "Registrar llegada a mano" con motivo;
  - una vista de Clientes.

### C · Recorrido `/demo` (`feat/recorrido-demo`)

- Tres marcos sincronizados (cliente, equipo y personal), un botón "Siguiente paso" y una nota corta por paso que explica qué pasa y por qué.
- Un panel de decisiones pendientes para Edgar.

## Seguridad (resumen)

- Las reglas viven en el dominio, la web no las repite, y todas las acciones pasan por `aplicar()`.
- QR y PIN:
  - aleatorios, con `crypto.getRandomValues`;
  - de un solo servicio y válidos solo ese día;
  - con intentos limitados;
  - nunca en la bitácora ni en lo que ve el equipo.
- El código de acceso es de un solo uso, vence y tiene límites. En la fase 2 se guarda solo su hash y se envía por WhatsApp.
- El personal no ve el teléfono del cliente, y el contacto pasa por Fixer.
- `X-Frame-Options: SAMEORIGIN`, para que `/demo` pueda mostrar las pantallas en marcos del mismo sitio.
