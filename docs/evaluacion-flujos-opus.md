# Evaluación de flujos: qué cambia y por qué

Para Angel. Una decisión por punto, en corto. El plan técnico para Cursor está en `docs/plan-flujos-reales.md`.

## 1. Layout, flujo y errores

**Decisión:** dejamos de pulir pantallas sueltas y rehacemos los tres recorridos completos: cliente, proveedor y equipo. Cada pantalla tiene una sola tarea y un solo botón principal.
**Por qué:** los errores que viste salen de estados mezclados (cliente, equipo y demo en el mismo lugar) y no de detalles visuales. Si arreglamos el flujo, el layout queda simple.

## 2. La casa se registra una vez

**Decisión:** al crear la cuenta registras tu primera casa. Después, para pedir un servicio solo **eliges** una casa guardada o agregas otra. La solicitud guarda una referencia a la casa, no una copia que tengas que llenar otra vez.
**Por qué:** ahora la solicitud pide otra vez dirección, cuartos y baños aunque ya los tengamos (`Solicitud.direccion`, `Solicitud.inmueble`). Eso cansa y genera datos que no coinciden.

## 3. Privacidad de la casa

**Decisión:** quitamos los metros cuadrados. Pedimos solo lo que cambia el precio o el trabajo:

| Dato | ¿Para qué? | ¿Quién lo ve y cuándo? |
|---|---|---|
| Nombre corto ("Casa", "Apto de mamá") | Que elijas rápido | Solo tú |
| Casa o apartamento, cuartos, baños, niveles | Tiempo y precio | Equipo siempre; proveedor desde que se le ofrece |
| Mascotas (sí/no) | Seguridad y alergias | Igual que arriba |
| Municipio y zona | Asignar a alguien cercano | Igual que arriba |
| Dirección exacta, referencias y cómo entrar (garita, quién abre) | Llegar | Equipo (cada vez que la abre queda registrado). Proveedor **solo cuando ya está asignado y desde el día anterior al servicio**; se le oculta 2 horas después de terminar |
| Ubicación en el mapa (opcional) | Llegar y confirmar que llegó | **Cambió en 2A:** igual que la dirección exacta (cliente, equipo y la persona asignada desde el día anterior hasta 2 h después de terminar). Propuesta para Edgar |

**Por qué:** los metros cuadrados casi nadie los sabe, no mejoran el precio más que cuartos y baños, y suenan a "cuánto vale tu casa". Nunca pedimos fotos del interior, horarios en que la casa está sola ni qué cosas de valor hay. Las fotos del servicio las ven solo tú y nuestro equipo, y se borran a los 30 días si no hay reclamo. El aviso de privacidad debe actualizarlo Fixer con su asesor legal; nosotros no redactamos texto legal.

## 4. Verificación del servicio

**Decisión: combinación de cinco piezas, no solo PIN.**

1. **Sabes quién llega.** Desde que se asigna, ves nombre, foto y "identidad verificada por Fixer". Si vives en colonia o condominio, mandamos nombre y foto a quien tú indiques para la garita.
2. **Llegada con ubicación, hora y foto.** El proveedor marca "Llegué" desde su teléfono: guardamos hora, distancia a tu casa y una foto de la fachada o la puerta. Si no hay señal, se guarda en el teléfono y se envía después con la hora original.
3. **Código de llegada, cuando hay alguien.** Tú, o quien abre (empleada, conserje, vecino), tienen un código de 4 dígitos. Si lo dicta, la llegada queda "confirmada en persona". Si no hay nadie, igual se puede marcar con ubicación y foto, y **te avisamos al momento** con un botón "Esto no es cierto".
4. **Fotos antes y después.** Mínimo tres de cada una, tomadas en el momento con la cámara (no de la galería), con hora. Para marcar "Terminé" se necesitan las fotos y un tiempo mínimo según el servicio.
5. **24 horas para confirmar.** Al terminar te llega "¿Todo bien?". Puedes confirmar o reportar un problema. Si no respondes en 24 horas, se confirma solo. Al proveedor se le paga hasta que se confirma.

**Si alguien no está de acuerdo:** se abre un reclamo. Nuestro equipo ve todo junto (horas, distancia, código, fotos) y decide: a favor del cliente (se repite o se devuelve), a favor del proveedor o una parte. Llevamos la cuenta de reclamos por persona; quien acumula reclamos que pierde sale de Fixer.

**Por qué no solo PIN:** el PIN necesita que alguien esté en casa, y muchos clientes no están. Además, el cliente podría no darlo para negar el servicio, y una empleada podría darlo sin que se haya hecho el trabajo. Tampoco dice nada de *qué* se hizo. La ubicación prueba que llegó, las fotos muestran el trabajo y la ventana de 24 horas pone una fecha límite al reclamo. Juntas, a ninguno de los dos le conviene mentir. Todo funciona con datos móviles normales: las fotos se reducen antes de enviarlas y no hace falta un mapa en vivo.

**Efectivo:** se permite. El proveedor anota cuánto cobró al terminar y tú lo confirmas en el mismo "¿Todo bien?". Si los montos no coinciden, se abre un reclamo automáticamente. Recomendamos transferencia o tarjeta como opción principal.

**En el modelo de prueba:** la ubicación se toma del teléfono si das permiso. Si no hay permiso, se usa la ubicación guardada de la casa con una pequeña variación, y desde el teléfono del proveedor se puede marcar "Estoy lejos" para probar el caso malo. Las fotos se guardan como miniaturas. Las 24 horas se cuentan con el reloj real, y en las pruebas automáticas se adelanta el reloj.

## 5. Inicio de sesión separado

**Decisión:** `/ingresar` es solo para clientes y también se abre desde la landing. El equipo entra por `/equipo/entrar`, una página aparte sin enlace visible en la landing. Los proveedores entran por `/proveedor/entrar` con su teléfono y un código.

**Causa raíz del bug** (no pudiste entrar al CRM y no salió ningún error):
- `apps/web/src/features/acceso/components/vista-ingresar.tsx:29`: la ruta de destino se calcula con el parámetro `?equipo=1` de la URL, no con la pestaña que elegiste. Al entrar por `/ingresar` sin ese parámetro y escoger "Equipo Fixer", el destino queda en `/mi-hogar`.
- `vista-ingresar.tsx:309`: el inicio de sesión del equipo funciona y te manda a `/mi-hogar`.
- `apps/web/src/features/acceso/components/proteger-cliente.tsx:20`: `/mi-hogar` ve una sesión de equipo (no de cliente) y te regresa a `/ingresar` sin decir nada. Parece que "no pasó nada".
- Desde la landing sí funcionó porque la sesión de equipo ya estaba guardada y el botón "Panel" va directo a `/panel/resumen` (`botones-cuenta.tsx:61`, `pie.tsx:29` usa `?equipo=1`).

## 6. Estado que se queda pegado

**Decisión:** "Necesito un servicio" y "Ofrezco mi oficio" dejan de ser pestañas de la misma landing. `/` es para clientes y `/trabaja` es para proveedores, cada una con sus textos y botones. Ningún estado de una persona sobrevive al cerrar sesión ni al cambiar de cuenta.

**Causas raíz:**
1. `apps/web/src/features/landing/model/rol.tsx:21`: la opción elegida vive en un `useState`. Con `cacheComponents` activo, Next 16 guarda la página anterior oculta en vez de desmontarla, así que al volver a `/` el estado sigue en "oficio".
2. `apps/web/src/features/landing/components/botones-cuenta.tsx:37`: con "oficio", el botón dice "Crear cuenta" pero lleva a `/trabaja`. El texto y el destino no coinciden.
3. `botones-cuenta.tsx:30`: con sesión de equipo, el botón principal del cliente dice "Trabaja con Fixer". Tras entrar al panel, la landing muestra los botones equivocados.
4. `botones-cuenta.tsx:69`: el parámetro `?equipo=0` no significa nada y manda a quien ofrece su oficio al inicio de sesión de clientes.
5. `vista-ingresar.tsx:31-32`: la pestaña se lee de la URL solo la primera vez. Si te redirigen a la misma página con otros parámetros, la pestaña no cambia (esto también causa el bug 5).
6. `apps/web/src/features/solicitud/hooks/use-borrador.ts:6` y `:44`: el borrador de la solicitud se guarda sin saber de quién es, y guarda `enviada`. Otra cuenta en el mismo navegador ve el borrador o la pantalla de "enviada" del anterior. `cerrarSesion()` (`use-sesion.ts:103-105`) no lo borra.
7. `apps/web/src/features/solicitud/components/asistente-solicitud.tsx:72-73`: los datos del cliente se llenan una sola vez (`useRef`). Si cambias de cuenta, quedan el nombre y el teléfono del anterior.
8. `apps/web/src/features/hogar/hooks/use-cliente-demo.ts:5` y `selector-cliente`: hay un segundo "cliente activo" aparte de la sesión, solo para la demo. Lo quitamos.
9. `apps/web/src/features/recorrido/hooks/use-recorrido.ts:54-58`: el recorrido guía cambia la sesión por su cuenta y la guarda aparte. Como el producto deja de ser una demo, el recorrido ya no toca sesiones.

## 7. Carrito

**Decisión:** no hacemos una tienda con carrito. Usamos un resumen **"Tu solicitud"** que siempre está a la vista: a la derecha en computadora y como barra abajo en el teléfono. Ahí ves la casa, el servicio, los extras (refrigerador, horno, ventanas por dentro, planchado), la fecha y el precio "desde". Cada cosa se cambia ahí mismo.
**Por qué:** pides un servicio para una casa y una fecha, no varias compras sueltas. Un carrito invita a mezclar casas y fechas que después no se pueden atender juntas. El resumen da la misma claridad sin esa confusión.

## 8. Landing

**Decisión:** pasamos de 9 a 6 secciones: portada, así funciona, por qué confiar (verificación), oficios, preguntas y cierre. La historia de Don Neto queda como una franja corta y "Equipo" y "Qué es Fixer" se integran en "por qué confiar". Cada sección tiene una sola idea, con 96 px de espacio arriba y abajo en teléfono y 128 px en computadora.
**Por qué:** ahora hay demasiadas ideas en la primera vista y la pestaña de rol duplica todo el contenido.

## 9. Producto real, no demo

**Decisión:** el modelo de prueba arranca casi vacío: catálogo, 2 personas del equipo y 3 proveedores aprobados. Sin clientes ni solicitudes de ejemplo. Quitamos "entrar con cuenta de ejemplo", el PIN visible, el selector de cliente de Mi hogar, el selector de usuario del panel y los avisos de "datos de ejemplo" en lo que ve el cliente. "Borrar datos de prueba" queda solo para admin en Ajustes. Los datos abundantes se quedan solo en las pruebas automáticas.
**Por qué:** con datos de ejemplo es imposible saber si el flujo de verdad funciona. Así se prueba de punta a punta: crear cuenta → registrar casa → pedir → cotización → pago → asignación → llegada → fotos → confirmación → calificación. Y también: postular → revisión en el panel → aprobado → entra como proveedor.
