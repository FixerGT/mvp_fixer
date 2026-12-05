# Plan técnico: flujos reales de punta a punta

Para Cursor. Rama: `feat/flujos-reales`. Decisiones y porqués: `docs/evaluacion-flujos-opus.md`.
Reglas: `AGENTS.md` y `docs/fixer-design-system.md`. Las reglas del negocio viven en `packages/domain`, los datos se acceden solo con `FixerRepository` y no se agregan colores ni fuentes nuevas.
Cada paso termina con `pnpm lint && pnpm typecheck && pnpm test` en verde y **un commit** (mensaje sugerido entre paréntesis). `pnpm build` y e2e al cierre de cada bloque (A–F).

---

## Bloque A · Bugs de acceso y estado (primero, independientes)

### A1. Separar el inicio de sesión del equipo (`fix(acceso): entrada del equipo aparte`)
- Nueva ruta `apps/web/src/app/(equipo-acceso)/equipo/entrar/page.tsx`. Solo compone `<MarcoIngresar><VistaEntrarEquipo/></MarcoIngresar>`. Usa `metadata.robots = { index: false }`.
- Mover `FormularioEquipo` de `features/acceso/components/vista-ingresar.tsx` a `features/acceso/components/vista-entrar-equipo.tsx`:
  - Destino: `rutaSiguienteValida(params.get('siguiente'), '/panel/resumen')`. Además, **solo** acepta rutas que empiecen con `/panel`. Agregar `rutaPermitida(sesionTipo, ruta)` en `features/acceso/lib/siguiente.ts`.
  - El selector usa todos los `UsuarioInterno` activos. Quitar la lista fija `['u-andrea','u-lucia','u-jorge']` (`vista-ingresar.tsx:286`).
  - Quitar "PIN de demostración" de la pantalla (`:340`).
- `vista-ingresar.tsx` queda solo para clientes. Quitar el tablist "Soy cliente / Equipo Fixer" (`:31`, `:38-62`) y el `<details>` "Entrar con una cuenta de ejemplo".
- La pestaña entrar/crear **se deriva de la URL** (`?modo=crear`) con `router.replace`, no con `useState` inicial (`:32`).
- `requiere-sesion.tsx:25` redirige a `/equipo/entrar?siguiente=…`.
- `proteger-cliente.tsx:20`: si hay sesión de **otro tipo**, no redirigir en silencio. Mostrar un estado "Entraste como equipo Fixer" con botón "Cerrar sesión y entrar como cliente".
- El inicio de sesión de clientes ignora un `siguiente` que empiece con `/panel` o `/proveedor`.
- Landing: quitar `?equipo=1` de `pie.tsx:29` (sin enlace al equipo) y `?equipo=0` de `botones-cuenta.tsx:69`.
- **Criterio:** desde `/ingresar` es imposible llegar al panel. Desde `/equipo/entrar` con PIN válido se llega a `/panel/resumen`. Un PIN inválido muestra el error en el campo, con foco.

### A2. Landing sin estado de rol (`fix(landing): cliente y oficio son caminos distintos`)
- Eliminar `rol` y `cambiado` de `features/landing/model/rol.tsx`. Queda solo el registro del diálogo Ingresar; renombrar a `model/dialogo.tsx`.
- `hero.tsx`: quitar `SelectorRol`. Hero solo de cliente. En su lugar va un enlace de texto "¿Ofreces tu oficio? Trabaja con Fixer" → `/trabaja`.
- `asi-funciona.tsx` y `cta-final.tsx`: usar solo los textos de cliente. `HERO.oficio`, `PASOS.oficio` y `CTA_FINAL.oficio` pasan a `features/postulacion/content/textos.ts` para `/trabaja`.
- `botones-cuenta.tsx`: el texto y el destino salen de **una sola tabla** `CTA_POR_SESION` en `content/textos.ts`:
  - `null` → "Crear cuenta" `/ingresar?modo=crear` + "Ingresar" (abre el diálogo)
  - `cliente` → "Pide una limpieza" `/solicitar` + "Mi hogar" `/mi-hogar`
  - `equipo` → el mismo CTA que `null` (la landing es para clientes) + un enlace pequeño "Ir al panel" en el nav
  - `proveedor` → igual que `null` + "Mis servicios" `/proveedor`
- **Criterio:** elegir algo en `/trabaja`, volver con el botón Atrás y con un `<Link>` a `/`: el hero y los CTA siempre son los de cliente. Con sesión de equipo, el CTA principal nunca dice "Trabaja con Fixer".

### A3. Estado limpio al cambiar de cuenta (`fix(estado): borrador por cuenta y limpieza al salir`)
- `features/acceso/hooks/use-sesion.ts`:
  - `cerrarSesion()` borra **todas** las claves con prefijo `fixer-` en localStorage y sessionStorage, excepto las de la lista `CLAVES_DEL_NAVEGADOR = ['fixer-demo-v3', 'fixer-panel-sidebar', 'fx-intro']`. El almacén mock se nombra en `apps/web/src/shared/lib/repositorio.ts:15`.
  - Exportar `claveDeCuenta(base)` → `${base}:${sesion.tipo}:${sesion.id}`.
  - `guardarSesion` con un id distinto al actual llama antes a `cerrarSesion()`. Quitar las llamadas manuales `cerrarSesion(); guardarSesion(...)` repetidas.
- `features/solicitud/hooks/use-borrador.ts`: la clave pasa a `claveDeCuenta('fixer-solicitud-borrador')`. `enviada` **no se persiste**: tras enviar se navega a `/s/[token]` y se borra el borrador.
- `asistente-solicitud.tsx:72-73`: quitar `sesionPrefill` (`useRef`). Ya no hay nombre ni teléfono en el borrador (vienen del `Cliente`, ver C2).
- Borrar `features/hogar/hooks/use-cliente-demo.ts`, `features/hogar/components/selector-cliente.tsx` y `panel-shell/components/selector-usuario.tsx`. El actor del panel sale **solo** de la sesión. `use-panel.tsx:8` (`fixer-panel-usuario`) se elimina.
- `features/recorrido`: el recorrido ya no cambia de sesión. Quitar `CLAVE_SESION_PREVIA` y `cambiarSesionHacia`. Queda solo dentro del panel, como ayuda opcional desde `/panel/ayuda`, y funciona con datos vacíos (los pasos que necesitan un registro se saltan si no hay).
- **Unit:** `use-sesion.test.ts` (limpieza de claves) y `borrador.test.ts` (la clave depende de la cuenta).
- **Criterio:** la cuenta A deja un borrador, sale y entra la cuenta B: B ve un formulario vacío. Grep de `localStorage|sessionStorage` en `apps/web/src`: solo aparece en `use-sesion.ts`, `use-borrador.ts`, `panel-shell.tsx` (colapsado), `avisos.ts` (leídos, con `claveDeCuenta`) y `loader-marca.tsx`.

---

## Bloque B · Dominio

Todo en `packages/domain/src`, con pruebas en el mismo folder.

### B1. Hogar (`feat(domain): Hogar reemplaza Propiedad`)
`hogar/tipos.ts`:
```ts
export type TipoInmueble = 'casa' | 'apartamento'
export interface Hogar {
  id: string; clienteId: string
  alias: string                         // "Casa", "Apto de mamá"
  tipo: TipoInmueble
  habitaciones: number; banos: number; niveles: number   // niveles=1 si apartamento
  mascotas: boolean
  ubicacion: { municipioId: MunicipioId; zona: number | null }       // pública para proveedor ofertado
  privado: {
    direccion: string; referencias: string
    acceso: { tipo: 'directo' | 'garita' | 'recepcion'; instrucciones: string }
    coordenadas: { lat: number; lng: number } | null                 // nunca se muestra
    personasDeConfianza: PersonaConfianza[]                            // quien abre
  }
  archivada: boolean
  creadaEn: string; actualizadaEn: string
}
export interface PersonaConfianza { id: string; nombre: string; telefono: string; relacion: 'empleada' | 'conserje' | 'familiar' | 'vecino' | 'otro' }
```
- Quitar `metrosCuadrados` y `notas` libres del inmueble. Quitar `metrosCuadrados` de `hogar/estimacion.ts`: la estimación usa habitaciones, baños y niveles. Actualizar `estimacion.test.ts`.
- `hogar/esquemas.ts`: `hogarSchema`, `nuevoHogarSchema` y `personaConfianzaSchema` (teléfono GT).
- `hogar/privacidad.ts`:
  ```ts
  export type Lector = { tipo: 'cliente' | 'agente' | 'admin' | 'proveedor'; id: string }
  export function vistaHogar(h: Hogar, s: Solicitud | null, lector: Lector, ahora: string): HogarVisible
  ```
  - El cliente dueño ve todo.
  - Agente y admin ven todo **excepto** `coordenadas`. El repositorio registra en la bitácora `accion: 'vio_direccion'`.
  - El proveedor ve `privado` solo si `s.proveedorId === lector.id` y `s.estado ∈ {asignada, en_curso}` y `ahora ≥ inicioDelDiaAnterior(s.fecha)`, o si el estado es `finalizada` y `ahora ≤ salida + 2h`. En los demás casos `privado = null`.
- Tests `privacidad.test.ts`: los 6 casos de la tabla, más el caso de otro proveedor.

### B2. Solicitud con hogar e ítems (`feat(domain): solicitud por hogar con ítems`)
- `solicitud/tipos.ts`:
  - `Solicitud` reemplaza `municipioId, zona, direccion, referencias, inmueble, cliente{nombre,telefono}` por:
    - `clienteId: string`
    - `hogarId: string`
    - `hogarSnapshot: { tipo, habitaciones, banos, niveles, mascotas, municipioId, zona }` (sin datos privados; congela el tamaño cotizado)
    - `items: ItemSolicitud[]`
    - `metodoPago: 'transferencia' | 'tarjeta' | 'efectivo'`
    - `verificacion: Verificacion`
    - `disputa: Disputa | null`
  - `ItemSolicitud { servicioId: string; cantidad: number }`. Exactamente un ítem `tipo:'base'` y 0–6 ítems `tipo:'extra'`.
- `catalogo/servicios.ts`:
  - Agregar `tipo: 'base' | 'extra'` y `minutosMinimos`.
  - Extras iniciales con `precioDesde: null` (FIXO confirma): `extra-refrigerador`, `extra-horno`, `extra-ventanas`, `extra-planchado`, `extra-closet`.
  - No inventar montos.
- `solicitud/carrito.ts` (nombre interno; en pantalla se llama "Tu solicitud"). Funciones puras:
  - `agregarExtra`, `quitarExtra`, `cambiarBase`
  - `resumen(items, catalogo, hogarSnapshot)` → `{ lineas, desdeCentavos | null, minutosEstimados }`
  - `validarItems` (una base, sin duplicados, extras compatibles con la base)
- `nuevaSolicitudSchema`: `{ idempotencyKey, hogarId, items, fecha, turno, metodoPago, aceptaPrivacidad }`.
- Tests `carrito.test.ts`.

### B3. Verificación en la máquina de estados (`feat(domain): verificación de llegada, salida y confirmación`)
`solicitud/verificacion.ts`:
```ts
export interface RegistroUbicacion { lat: number; lng: number; precisionM: number; distanciaM: number | null }
export interface Llegada {
  en: string                        // hora del dispositivo al marcar (puede llegar tarde por falta de señal)
  recibidaEn: string                // hora del servidor
  ubicacion: RegistroUbicacion | null
  fotoFachada: FotoServicio
  codigo: 'correcto' | 'sin_codigo' // 'incorrecto' no se guarda: se rechaza
  confianza: 'alta' | 'media' | 'baja'
}
export interface Salida { en: string; recibidaEn: string; ubicacion: RegistroUbicacion | null; cobroEfectivoCentavos: Centavos | null }
export interface FotoServicio { id: string; momento: 'fachada' | 'antes' | 'despues'; tomadaEn: string; tipoMime: 'image/jpeg' | 'image/webp'; miniatura: string /* dataURL ≤ 60 KB en mock */ }
export interface Verificacion {
  codigoLlegada: string             // 4 dígitos, se genera al asignar
  llegada: Llegada | null
  fotos: FotoServicio[]
  salida: Salida | null
  ventanaHasta: string | null       // salida + config.horasConfirmacion
  confirmacion: { por: 'cliente' | 'automatica'; en: string; efectivoDeclaradoCentavos: Centavos | null } | null
}
export interface Disputa {
  abiertaPor: Actor; en: string
  motivo: 'no_llego' | 'incompleto' | 'dano' | 'cobro' | 'otro'
  detalle: string
  resolucion: { resultado: 'favor_cliente' | 'favor_proveedor' | 'parcial'; nota: string; por: Actor; en: string } | null
}
```
- `confianza` es una función pura `confianzaLlegada(distanciaM, codigo, precisionM)`:
  - `alta` = código correcto, o distancia ≤ 150 m con precisión ≤ 100 m
  - `media` = distancia ≤ 500 m, o sin coordenadas de la casa pero con foto
  - `baja` = cualquier otro caso
- `distanciaM`: haversine en `util/geo.ts`.

Estados (`ESTADOS`): `solicitada, cotizada, confirmada, asignada, en_curso, finalizada, en_disputa, cerrada, cancelada`. `finalizada` ahora significa "esperando tu confirmación" (etiqueta: "Por confirmar").

`TipoActor` agrega `'proveedor'`. Acciones nuevas en `accionSchema` y `ROLES_POR_ACCION`:

| Acción | Quién | Desde → a | Precondiciones |
|---|---|---|---|
| `asignar` (cambia) | agente, admin | confirmada → asignada | Igual que hoy, además genera `codigoLlegada` |
| `registrar_llegada` {en, ubicacion?, foto, codigo?} | proveedor asignado | asignada → en_curso | `fecha` es hoy (hora de Guatemala) y el turno no ha pasado. Si `codigo` viene y no coincide, error `CODIGO_INCORRECTO`. Si confianza = `baja`, se acepta pero se crea un aviso al equipo y al cliente |
| `subir_foto` {momento, foto} | proveedor asignado | en_curso | máximo 12 fotos |
| `registrar_salida` {en, ubicacion?, cobroEfectivo?} | proveedor asignado | en_curso → finalizada | ≥3 fotos `antes` y ≥3 `despues`, `en - llegada.en ≥ minutosMinimos(base)`, `cobroEfectivo` obligatorio si `metodoPago = efectivo`. Fija `ventanaHasta` |
| `confirmar_servicio` {efectivoDeclarado?} | cliente | finalizada → cerrada | Si es efectivo y el monto declarado ≠ cobrado, pasa a `en_disputa` con motivo `cobro` |
| `abrir_disputa` {motivo, detalle} | cliente | en_curso, finalizada → en_disputa | `ahora ≤ ventanaHasta` (o en curso) |
| `vencer_ventana` | sistema | finalizada → cerrada | `ahora > ventanaHasta`. `confirmacion.por = 'automatica'` |
| `resolver_disputa` {resultado, nota} | agente, admin | en_disputa → cerrada | nota ≥ 10 caracteres |
| `iniciar` / `finalizar` (hoy internos) | **se eliminan** | | Solo el proveedor marca llegada y salida. El equipo puede `registrar_llegada` con `codigo: 'sin_codigo'` y `confianza: 'baja'` como respaldo, y eso queda en la bitácora |
| `registrar_llamada` | agente, admin | | Deja de ser requisito de cierre (`requisitosCierre: ['pago_verificado']`); sigue disponible como nota |
| `evaluar` | cliente | cerrada | Sin cambios |

- `cancelar`: ya no se puede desde `en_curso` (ya es así).
- `config/fixo.config.ts`: agregar `horasConfirmacion: 24`, `retencionFotosDias: 30`, `radioLlegadaM: 150`, `metodosPago: ['transferencia','tarjeta','efectivo']`.
- `maquina.ts` `aplicar()` agrega los eventos de bitácora `llegada`, `foto`, `salida`, `confirmacion`, `disputa_abierta`, `disputa_resuelta` y `ventana_vencida`. Las fotos van sin el dataURL en `despues`: solo id y momento.
- Exportar `pendientesDeVencer(solicitudes, ahora)` para que el repositorio aplique `vencer_ventana` de forma perezosa.
- Tests `verificacion.test.ts`: cada fila de la tabla, más confianza (alta/media/baja), código incorrecto, fotos insuficientes, duración mínima, efectivo con montos distintos y ventana vencida justo en el borde (= no vence; > vence).

### B4. Proveedor con acceso (`feat(domain): cuenta de proveedor`)
- `Proveedor` agrega:
  - `foto: string | null` (miniatura)
  - `identidadVerificadaEn: string | null`
  - `reclamosPerdidos: number`
- `postulacion/reglas.ts`: al aprobar, el proveedor queda con `identidadVerificadaEn` = momento de aprobación (la revisión de DPI ya ocurre en las etapas).
- `acceso/esquemas.ts`: `iniciarSesionProveedorSchema { telefono, codigo(6) }`.

---

## Bloque C · Repositorio y mock (`packages/data`)

### C1. Contrato (`feat(data): contrato para hogares, verificación y proveedores`)
`repositorio.ts` cambia:
- `listarPropiedades`, `guardarPropiedad` → `listarHogares(clienteId)`, `guardarHogar(h, actor)` y `archivarHogar(id, actor)`.
- `obtenerHogarPara(hogarId, solicitudId | null, lector)` → `HogarVisible` (aplica `vistaHogar` y registra `vio_direccion` para agente o admin).
- `crearCuentaCliente(input & { primerHogar: NuevoHogarInput })`: crea cliente y hogar de forma atómica (todo o nada).
- `crearSolicitud(input, actor)`: `clienteId` sale del actor, no del formulario.
- `listarServiciosDeProveedor(proveedorId, rango)` y `obtenerServicioParaProveedor(solicitudId, proveedorId)`.
- `pedirCodigoProveedor(telefono)` → `{ ok }` e `iniciarSesionProveedor({telefono, codigo})`.
- `ejecutar(...)` sin cambios de firma (acepta las nuevas acciones).
- Eliminar `listarClientes()` de la interfaz pública del cliente. Solo lo usa el panel; renombrar a `buscarClientes(texto)`.

### C2. Mock (`feat(data): mock con verificación y vencimiento perezoso`)
- `mock-repository.ts`:
  - Antes de cualquier `listarSolicitudes`, `obtenerSolicitud` u `obtenerPorToken`, aplicar `vencer_ventana` a `pendientesDeVencer(…, this.reloj())` con actor `sistema`.
  - Inyectar `reloj: () => string` en el constructor (default `new Date().toISOString()`) para las pruebas.
- Código de proveedor mock: `pedirCodigoProveedor` guarda un código de 6 dígitos y lo **devuelve solo** si `process.env.NEXT_PUBLIC_FIXER_MOCK === '1'`. La UI lo muestra dentro de `AvisoDemo` y en ningún otro lado.
- Ubicación mock: `apps/web/src/shared/lib/ubicacion.ts` con la interfaz `ObtenerUbicacion` (`navigator.geolocation` con un timeout de 10 s). Si no hay permiso o hay error, devuelve `null`; la llegada se marca con foto y confianza media o baja. Sin simuladores escondidos en producción.
- Fotos: `apps/web/src/shared/lib/fotos.ts` toma un `File` de `<input type="file" accept="image/*" capture="environment">`, lo reduce con `<canvas>` a ≤ 1280 px (envío) y a 320 px webp (miniatura ≤ 60 KB, la que guarda el mock). `tomadaEn` = `file.lastModified`; si difiere en más de 10 min de ahora, se rechaza con "Toma la foto en este momento".
- **Semilla** (`semilla.ts`, `semilla-hogar.ts`, `semilla-postulaciones.ts`):
  - La semilla por defecto incluye: catálogo (bases + extras), `UsuarioInterno` (1 admin, 1 agente) y 3 `Proveedor` aprobados con municipios distintos y teléfono ficticio `5555-01xx`. **0 clientes, 0 solicitudes, 0 postulaciones.**
  - Mover la semilla rica actual a `packages/data/src/mock/fixtures/` y usarla solo en las pruebas (`crearMockConFixtures()`).
  - Subir la clave del almacén de `'fixer-demo-v2'` a `'fixer-demo-v3'` (`apps/web/src/shared/lib/repositorio.ts:15`) para descartar datos viejos de quienes ya probaron.
- Tests:
  - `mock-repository.verificacion.test.ts`: flujo completo con reloj falso; la ventana vence sola; `obtenerHogarPara` según lector y hora; bitácora `vio_direccion`.
  - Actualizar `hogar.test.ts`, `semilla.test.ts` y `acceso.test.ts`.

---

## Bloque D · Web: cliente

### D1. Crear cuenta con primera casa (`feat(cliente): cuenta y primera casa en un paso`)
- `/ingresar?modo=crear`: asistente de 2 pasos en `features/acceso/components/crear-cuenta/`:
  1. Tus datos: nombre, teléfono, correo opcional y contraseña.
  2. Tu casa: alias, casa o apartamento, cuartos, baños, niveles (solo si es casa), mascotas, municipio y zona, dirección, referencias, cómo se entra (directo, garita o recepción, con instrucciones) y el botón opcional "Usar mi ubicación actual" (texto: "Solo la usamos para confirmar que el proveedor llegó. Nadie la ve.").
- Un solo `Boton principal` por paso. Al terminar: `/solicitar`. Si hay `?siguiente=` válido, se usa ese.
- Reusar el formulario de casa: `features/hogar/components/formulario-hogar.tsx` (reemplaza `formulario-propiedad.tsx`; quitar el campo m²).

### D2. Mi hogar (`feat(cliente): Mi hogar centrado en el próximo servicio`)
- Ruta `/mi-hogar` (sin cambios). `/mi-hogar/propiedad/*` → `/mi-hogar/casas/nueva` y `/mi-hogar/casas/[id]`. Agregar `/mi-hogar/servicios/[id]` (seguimiento con sesión; `/s/[token]` sigue para enlaces de WhatsApp).
- Layout (`features/hogar/components/vista-mi-hogar.tsx`):
  - Contenedor `mx-auto max-w-5xl px-4 md:px-8 py-8 md:py-12`. Grid `md:grid-cols-[1fr_340px] gap-8`.
  - Columna principal:
    1. `h1` "Hola, {nombre}" (`font-head text-[28px] md:text-[32px]`).
    2. Botón principal "Pide una limpieza" (`mt-6`).
    3. Tarjeta **Próximo servicio** (`mt-8`, `Seccion p-6`). Muestra el estado y el siguiente paso, con el proveedor asignado (foto, nombre, "Identidad verificada") y el código de llegada en grande (`font-head text-[32px] tracking-[0.2em]`), con "Compártelo con quien abra".
    4. Lista "Tus servicios" (`mt-12`, `space-y-3`).
  - Columna lateral: "Tus casas", con tarjetas compactas (`p-4`, isométrica a 72 px, alias, "2 cuartos · 1 baño · Zona 10") y un enlace "Agregar casa". Debajo, "Quién abre" (personas de confianza).
  - En el teléfono, la columna lateral va debajo.
- Quitar el `AvisoDemo` del header del cliente (`app/(cliente)/layout.tsx`) y la isométrica grande.
- **Confirmación:** si hay un servicio `finalizada`, la tarjeta Próximo servicio se convierte en "¿Todo bien?":
  - Fotos antes y después en un carrusel de 3 columnas (`grid-cols-3 gap-2`, miniaturas `aspect-square rounded-control`).
  - Botón principal "Todo bien" y botón secundario "Tengo un problema" (abre `Dialogo` con motivo y detalle).
  - Texto: "Si no nos dices nada, lo damos por bueno el {fecha y hora}".
  - Si es efectivo: campo "¿Cuánto pagaste?" con el monto prellenado del proveedor.
- Avisos en tiempo real (mismo navegador o pestaña): cuando se marca la llegada con confianza baja o sin código, se muestra una `Alerta` arriba: "{Proveedor} marcó que llegó a las 9:02. ¿No es así?" con un botón que abre la disputa con motivo `no_llego`.

### D3. Solicitar con "Tu solicitud" (`feat(cliente): solicitud por casa con resumen`)
- `/solicitar` exige sesión de cliente. Si no hay sesión, va a `/ingresar?modo=crear&siguiente=/solicitar`. El asistente deja de pedir nombre, teléfono y dirección.
- Pasos (`features/solicitud`):
  1. **Casa**: tarjetas radio de las casas guardadas (`grid sm:grid-cols-2 gap-3`) y la opción "Otra casa", que abre el formulario de casa en un `Dialogo` y la guarda.
  2. **Servicio**: base (radio) y extras (checkbox con "desde Q__" o "Precio por confirmar").
  3. **Cuándo**: fecha, turno, quién abre (tú, una persona de confianza o nadie; si es "nadie", se muestran las instrucciones de acceso) y forma de pago.
  4. **Revisa y envía**: privacidad y "Enviar solicitud".
- Componente `features/solicitud/components/tu-solicitud.tsx`:
  - Desktop: `aside` `sticky top-20 w-[340px] Seccion p-6`. Líneas de `resumen()`, total "Desde Q__" (o "Te confirmamos el precio") y tiempo estimado. Cada línea tiene "Cambiar" (vuelve al paso) o "Quitar" (extras).
  - Móvil: barra fija abajo `h-16 px-4` con "Tu solicitud · 3" y "Desde Q__", que abre una hoja (`Dialogo` anclado abajo) con el mismo contenido. El botón principal del paso va encima de la barra (`pb-24` en el contenido).
- Layout: `max-w-5xl`, grid `md:grid-cols-[1fr_340px] gap-10`, cada paso `space-y-8`.
- Al enviar: `crearSolicitud` → `/mi-hogar/servicios/[id]` y se borra el borrador.
- Borrar `model/prefill-propiedad.ts` (+ test), `paso-donde.tsx` y los campos de contacto del borrador.

### D4. Seguimiento (`feat(cliente): seguimiento con verificación`)
- `features/seguimiento`:
  - `linea-tiempo.tsx` agrega los pasos "Llegó" (hora y "confirmado en persona" o "por ubicación"), "Terminó" (fotos) y "Confirmado".
  - `tarjeta-proveedor.tsx`: foto, nombre e identidad verificada; visible desde `asignada`.
  - `/s/[token]` muestra lo mismo, pero **sin** dirección (es un enlace que se comparte).

---

## Bloque E · Web: proveedor (nuevo)

### E1. Acceso y lista (`feat(proveedor): acceso por teléfono y servicios de hoy`)
- Rutas:
  - `app/(proveedor-acceso)/proveedor/entrar/page.tsx`
  - `app/(proveedor)/proveedor/layout.tsx` (protege con `RequiereSesionProveedor`; `SesionFixer.tipo` agrega `'proveedor'`)
  - `app/(proveedor)/proveedor/page.tsx` (Hoy y próximos)
  - `app/(proveedor)/proveedor/servicio/[id]/page.tsx`
- Feature `features/proveedor/{components,hooks,model,content}`. Layout móvil, `max-w-md mx-auto px-4 py-6`, Onest y textos grandes (`text-[16px]`). Toques ≥ 48 px.
- Lista: tarjetas por servicio con hora, zona, tipo y tamaño, y extras. La dirección solo aparece cuando `vistaHogar` lo permite. Antes de eso: "La dirección aparece el día anterior".

### E2. Llegada, fotos y salida (`feat(proveedor): llegada, fotos y salida`)
Pantalla de servicio, un paso a la vez, un botón principal:
1. **"Llegué"**: pide ubicación, toma la foto de la fachada y ofrece el campo opcional "Código (si hay alguien en casa)". Si sale `CODIGO_INCORRECTO`, se muestra el error en el campo.
2. **Fotos antes**: hasta 6, mínimo 3. Grid `grid-cols-3 gap-2`.
3. Trabajo en curso: cronómetro y botón "Agregar fotos después".
4. **"Terminé"**: fotos después (mínimo 3) y, si es efectivo, "¿Cuánto cobraste?".
- Cola sin señal: `features/proveedor/model/cola.ts` guarda las acciones pendientes en IndexedDB (o `localStorage` con `claveDeCuenta`) con su `en` original y las reintenta con `online`. La UI muestra "Guardado. Se enviará cuando tengas señal".
- Unit: `cola.test.ts` (orden y reintento sin duplicar; usa `idempotencyKey` por acción).

---

## Bloque F · Web: equipo (CRM en L) y landing

### F1. CRM (`feat(panel): verificación y reclamos`)
- `features/bandeja/model/bandeja.ts`: colas nuevas, "Por confirmar" (`finalizada`) y "Reclamos" (`en_disputa`, con contador en rojo coral en la navegación). Cuando se marca una llegada con confianza baja, aparece en "Atención".
- `features/detalle-solicitud`: nueva sección `verificacion.tsx` dentro del detalle:
  - Lista de definiciones: llegada (hora del dispositivo y del servidor, distancia en m, precisión, código sí/no, chip de confianza ok, sol o coral), salida y duración.
  - Fotos `grid grid-cols-4 gap-2` con lightbox `Dialogo`.
  - Dirección **oculta tras el botón "Ver dirección"** (registra `vio_direccion`).
- `features/disputas/components/resolver-disputa.tsx`: motivo y detalle del cliente, evidencia junto, radio de resultado y nota; botón principal "Resolver".
- `siguiente-paso.ts`: actualizar por estado (ya no hay "Iniciar" ni "Finalizar" para el equipo).
- Proveedores (`features/admin/components/proveedores.tsx`): mostrar foto, identidad verificada y reclamos perdidos.
- Layout L sin cambios de estructura: barra lateral de 240 px, barra superior de 56 px y contenido `p-6 md:p-8 max-w-[1200px]`. El detalle usa `lg:grid-cols-[1fr_360px] gap-6` con la verificación en la columna principal y las acciones en la lateral.
- Quitar `reiniciar-demo.tsx` del shell. En Ajustes (solo admin) queda "Borrar datos de prueba", con confirmación.

### F2. Landing (`feat(landing): 6 secciones con espacio`)
- `landing.tsx` en este orden: `Hero`, `AsiFunciona`, `Confianza` (absorbe `Equipo` y `QueEsFixer` y agrega los 3 puntos de verificación: "Sabes quién llega", "Fotos de antes y después", "Tienes 24 horas para confirmar"), `Historia` (franja corta: una ilustración y 2 líneas), `Oficios` (una fila), `Preguntas` (máximo 6) y `CtaFinal`.
- Borrar `equipo.tsx` y `que-es-fixer.tsx`. Mover las preguntas útiles a `preguntas.tsx`.
- Espaciado:
  - Secciones: `py-24 md:py-32`. Hero: `pt-10 pb-24 md:pt-20 md:pb-32`. Contenedor: `max-w-[1200px] px-4 md:px-8`.
  - Título → contenido: `mt-12 md:mt-16`. Entre tarjetas: `gap-6 md:gap-8`. Texto: `max-w-[34ch]`.
- Un solo botón principal en el hero ("Pide tu limpieza" → crear cuenta, o `/solicitar` si ya hay sesión de cliente). "Ingresar" es secundario y abre `dialogo-ingresar.tsx` (solo clientes).
- `/trabaja` recibe los textos de "oficio" y su propio "Así funciona" de 3 pasos.

---

## Bloque G · Pruebas e2e (Playwright)

### G1. Infra (`test(e2e): Playwright`)
- `pnpm --filter web add -D @playwright/test` (dependencia local, nada global). Crear `apps/web/playwright.config.ts` (webServer `pnpm dev`, proyectos `chromium` y `mobile-chrome` Pixel 7, `permissions: ['geolocation']`, `geolocation` configurable por test) y el script `test:e2e`.
- Helpers en `apps/web/e2e/utils.ts`: `limpiarAlmacen(page)`, `crearCliente(page, datos)`, `entrarEquipo(page)`, `entrarProveedor(page, tel)` y `fotoFalsa` (buffer jpg de 1 KB para `setInputFiles`).

### G2. Specs (`test(e2e): flujos reales`)
| Archivo | Comprueba |
|---|---|
| `acceso-separado.spec.ts` | `/ingresar` no tiene opción de equipo; `/panel` sin sesión → `/equipo/entrar`; PIN malo muestra error con `role=alert`; PIN bueno → `/panel/resumen`; con sesión de equipo, `/mi-hogar` muestra "Entraste como equipo Fixer" (no un ciclo de redirecciones) |
| `estado-landing.spec.ts` | Ir a `/trabaja`, `goBack()` y clic en el logo: el h1 es el de cliente y el CTA dice "Crear cuenta". Con sesión de equipo, ningún CTA de la landing dice "Trabaja con Fixer" |
| `estado-cuentas.spec.ts` | La cuenta A escribe un borrador y sale; entra B y `/solicitar` está vacío |
| `cliente-punta-a-punta.spec.ts` | Crear cuenta con casa → `/solicitar` sin pedir dirección → elegir casa, base y 2 extras → el resumen "Tu solicitud" muestra 3 líneas → enviar → el equipo cotiza → el cliente acepta y sube el comprobante → el equipo verifica y asigna → el proveedor ve la dirección solo con `page.clock` en el día anterior → llegada con código → 3+3 fotos → salida → el cliente "Todo bien" → calificar 5 |
| `verificacion-sin-cliente.spec.ts` | Llegada sin código y geolocalización a 2 km → el cliente ve la alerta "¿No es así?" → abre el reclamo → el equipo resuelve a favor del cliente → estado cerrada con resolución |
| `ventana-auto.spec.ts` | Salida → `page.clock.fastForward('24:00:01')` → recargar → cerrada con "Confirmado automáticamente" |
| `privacidad.spec.ts` | El proveedor B (no asignado) abre `/proveedor/servicio/[id]` → no ve la dirección; `/s/[token]` nunca muestra la dirección; en el panel, "Ver dirección" crea un evento en la bitácora |
| `postulacion.spec.ts` | Postular en `/trabaja` → el equipo mueve la postulación hasta aprobada → el proveedor entra con teléfono y código → ve "Sin servicios por ahora" |
| `movil-layout.spec.ts` | En Pixel 7, sin scroll horizontal en `/`, `/solicitar`, `/mi-hogar`, `/proveedor` y `/panel/bandeja` (`scrollWidth <= innerWidth`). La barra "Tu solicitud" no tapa el botón principal |
| `a11y.spec.ts` | `@axe-core/playwright` sin violaciones serias en las 6 pantallas principales |

---

## Criterios de aceptación globales (verificables)

1. `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm --filter web test:e2e` en verde.
2. `grep -rn "metrosCuadrados" apps packages` → 0 resultados.
3. `grep -rn "equipo=1\|equipo=0\|CONTRASENA_DEMO_CLIENTES\|PIN de demostración\|use-cliente-demo\|SelectorCliente" apps/web/src` → 0 resultados.
4. `grep -rn "useState<Rol>" apps/web/src` → 0 resultados.
5. Ninguna pantalla decide transiciones: `grep -rn "estado ===" apps/web/src/features/*/components` solo para mostrar, nunca antes de llamar a `ejecutar` sin `puede()`.
6. Con el almacén vacío, la landing, `/mi-hogar` (tras crear cuenta), la bandeja y `/proveedor` muestran estados vacíos con Don Neto y nunca datos de ejemplo.
7. Cada pantalla tiene exactamente un `Boton variante="principal"` (revisar en code review).
8. En lo que ve el cliente y el proveedor no aparecen "app", "plataforma", "sistema", "CRM" ni "demo", salvo `AvisoDemo` en `/proveedor/entrar` para el código mock.

## Orden y tamaño

A1 → A2 → A3 (bugs, se pueden revisar ya) → B1 → B2 → B3 → B4 → C1 → C2 → D1 → D2 → D3 → D4 → E1 → E2 → F1 → F2 → G1 → G2.
Son 19 commits. Si un paso pasa de ~400 líneas cambiadas, divídelo por componente. No hacer `git push` sin revisión.

## Fuera de alcance (anotar, no hacer)
- Mapa interactivo para fijar la casa. Pagos con tarjeta reales. SMS o WhatsApp reales (el mock solo registra el aviso). Verificación facial del proveedor al llegar (se puede agregar después comparando la foto de llegada con la del perfil). Texto legal nuevo de privacidad (lo redacta FIXO).
