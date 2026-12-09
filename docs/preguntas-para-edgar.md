# Preguntas para Edgar

Lo que necesitamos que Edgar decida para cerrar el flujo. Cada pregunta trae lo que hoy hace la propuesta, para que solo tenga que confirmar o cambiar. Todo queda configurable: cambiar una respuesta no obliga a rehacer pantallas.

---

## 1. Modelo de negocio

1. **¿Cómo gana Fixer?**
   - Opciones: comisión por servicio (¿qué %?), un margen sobre el precio del personal, o una cuota mensual para el personal.
   - Hoy la propuesta cobra al cliente un precio y le paga al personal aparte.
2. **¿Quién fija el precio?**
   - Hoy: precio "desde" por servicio, más extras (refrigerador, horno, ventanas por dentro, planchado), y el equipo cotiza el final.
   - ¿O quiere precio cerrado y automático según casa y servicio?
3. **¿Qué servicios lanzamos primero?** Hoy hay Cocina y baños limpios, Express y Esencial, con patio y área de mascotas aparte. ¿Entran otros oficios (plomería, electricidad, jardinería) y cuándo?
4. **Servicios recurrentes:**
   - ¿Hay descuento?
   - ¿Se cobra por visita o por mes?
   - ¿Va siempre la misma persona?
5. **¿En qué municipios arrancamos?** Hoy: Guatemala, Mixco, Villa Nueva, Santa Catarina Pinula, Fraijanes, San Miguel Petapa y otros cercanos.

## 2. Pagos

1. **¿Cuándo paga el cliente?**
   - Hoy: antes de asignar al personal.
   - Alternativas: después del servicio, o anticipo + saldo.
2. **¿Cómo paga?**
   - Hoy: transferencia con comprobante y efectivo con contraste de montos.
   - ¿Quiere tarjeta? Implica una pasarela con costo por transacción.
3. **Efectivo:**
   - ¿Se permite?
   - ¿Quién recibe el dinero?
   - ¿Cómo lo entrega el personal a Fixer?
4. **¿Factura?** ¿Fixer emite factura electrónica (FEL) por cada servicio? ¿A nombre de quién?
5. **¿Cuándo se le paga al personal?**
   - Hoy: cuando el cliente confirma el servicio o pasan 24 horas sin reclamo.
   - ¿Cada cuánto (diario, semanal) y por qué medio?
6. **¿Propina?**
   - Hoy (propuesta, en `politicas.ts`): al calificar, el cliente puede dejar Q 20, Q 30, Q 50 u otro monto (de Q 5 a Q 500), por transferencia o en efectivo.
   - El 100 % es para el personal; queda registrada para pagársela.
   - ¿Se le paga junto con su pago del servicio? ¿Se permite con tarjeta?

## 3. Cancelaciones y ausencias

1. **¿Hasta cuándo se cancela sin cargo?** Por ejemplo, 24 horas antes.
   - Hoy (propuesta, en `politicas.ts`): sin cargo hasta 24 horas antes del inicio del turno. Antes de confirmar, el cliente ve «Sin cargo hasta …».
2. **Si el cliente cancela tarde, ¿se cobra algo?** ¿Cuánto recibe el personal?
   - Hoy (propuesta): si ya aceptó el precio, el cargo es el 50 % y la mitad del cargo es para el personal. Puede ser un % o un monto fijo.
   - ¿Se cobra igual si todavía no ha pagado?
3. **Si el cliente no está en casa:**
   - ¿cuánto espera el personal?
   - ¿se cobra la visita?
4. **Si el personal no llega o cancela:**
   - ¿se reasigna automáticamente?
   - ¿hay compensación para el cliente?
   - ¿qué consecuencia tiene para el personal?
5. **¿Se puede reprogramar?** ¿Cuántas veces y con cuánta anticipación?
   - Hoy (propuesta): el cliente cambia la fecha hasta 2 veces, hasta 24 horas antes y como máximo a 60 días. El equipo puede cambiarla siempre. Cambiar la fecha no cobra nada.
6. **¿La persona asignada tiene que aceptar la nueva fecha?**
   - Hoy: si sigue libre en la nueva fecha, se queda; si tiene otro servicio, queda libre y el equipo asigna a otra persona. Las dos reciben un aviso.

## 4. Llegada y verificación

1. **¿Cómo confirmamos que llegó la persona correcta y que el cliente estaba?** Propuesta:
   - el cliente muestra un QR o dicta un código de 4 dígitos;
   - además se guardan la hora y la distancia a la casa;
   - si no hay nadie en casa, se marca igual con foto de la fachada y el cliente recibe "¿No es así?".
2. **Fotos antes y después:** hoy son mínimo 3 de cada una. ¿Le parece bien? ¿Las ve el cliente?
3. **¿Cuánto tiempo tiene el cliente para reclamar?** Hoy son 24 horas; si no responde, el servicio se confirma solo.
4. **¿Quién resuelve los reclamos y con qué criterio?** Repetir el servicio, devolver el pago o una parte.
5. **¿Qué pasa con el personal que acumula reclamos?** ¿Cuántos antes de salir de Fixer?
6. **¿Verificamos que la dirección existe antes del primer servicio?** Propuesta:
   - verificarla una vez, por llamada, foto de la fachada o pin en el mapa;
   - no asignar personal a una dirección sin verificar.
7. **¿Puede el equipo marcar una llegada a mano?** Propuesta: sí, con un motivo obligatorio. ¿Solo el día del servicio?

## 5. Ubicación, mapa y tiempo de llegada

1. **¿Pedimos al cliente marcar su casa en el mapa?** Propuesta:
   - sí, con un pin, además de la dirección y las referencias;
   - el pin le sirve al personal para llegar (botón "Abrir en Waze o Google Maps") y para medir la llegada.
2. **¿Desde cuándo ve el personal la dirección exacta?**
   - Propuesta: desde el día anterior al servicio.
   - Se oculta 2 horas después de terminar.
3. **"Voy en camino":** propuesta:
   - el personal comparte su ubicación solo desde que sale hasta que llega;
   - el cliente ve en cuánto llega;
   - la ubicación no se guarda.

   ¿Le parece?
4. **Mapas:**
   - Propuesta: mapas abiertos (MapLibre), sin costo al inicio.
   - Alternativa: Google Maps, con mejor búsqueda de direcciones pero cobro por uso al crecer.
5. **Detalles del pin y de "Voy en camino"** (ya armados como propuesta, se cambian en `fixo.config.ts`):
   - mover el pin más de 100 m pide volver a verificar la casa; poner el pin en una casa ya verificada no;
   - el tiempo estimado sin servicio de rutas usa 18 km/h en ciudad;
   - si el personal cierra la pantalla, el cliente ve "su última ubicación es de hace N min";
   - ¿mostramos "en camino" también en el enlace de seguimiento sin sesión? Hoy no.
6. **Proveedor de mapas para producción:** los mosaicos de OpenStreetMap solo sirven para el piloto. ¿MapTiler (con clave) u otro?

## 6. Comunicación

1. **Chat entre cliente y personal:** propuesta:
   - chat dentro de Fixer, sin intercambiar números de teléfono;
   - abierto desde la asignación hasta 24 horas después;
   - el equipo lo revisa si hay un reclamo.

   ¿Está de acuerdo? Ya está hecho así en el modelo de prueba. Falta confirmar:
   - **Cuánto se guardan los mensajes** después de cerrar el chat: propuesta, 90 días (si hay un reclamo, hasta que se resuelva).
   - **Con un reclamo abierto**, ¿el chat sigue abierto para que el equipo medie? Hoy, sí.
   - **Horas tras el servicio** (24) y **límite** (20 mensajes por minuto por persona).
   - Los teléfonos, correos y enlaces se ocultan con «•••». Los números escritos con letras no se detectan.
2. **WhatsApp:**
   - Recomendación escrita en `docs/propuesta-avisos-y-despliegue.docx`: WhatsApp para la clienta (código, precio listo, quién va, en camino, cambio de fecha y servicio nuevo para el personal). El correo no lo reemplaza. El servidor a comprar es un VPS de Vultr en Miami (4 GB, unos $24 al mes con respaldo): la base va en ese mismo servidor y cada noche sale una copia. Si nadie lo cuida, el piloto sigue en Vercel + Render + Supabase.
   - ¿qué avisos manda Fixer? Por ejemplo: código de acceso, cotización lista, persona asignada, en camino, "¿todo bien?";
   - ¿con qué número?
   - La versión automática (WhatsApp Business API) tiene costo por conversación.
   - ¿Quién administra la cuenta de Meta? Hace falta verificar el negocio y aprobar las plantillas. El 3000-3380 se queda para cuando una persona escribe.
3. **Atención al cliente:**
   - ¿horario?
   - ¿quién contesta?
   - ¿por llamada, WhatsApp o ambos?

## 7. Personal (proveedores)

1. **Requisitos para entrar:**
   - ¿DPI?
   - ¿antecedentes penales y policiacos?
   - ¿referencias?
   - ¿experiencia mínima?
   - ¿entrevista?
2. **¿Quién aprueba las postulaciones y en cuánto tiempo?**
3. **¿Capacitación?** ¿Uniforme o algo que lo identifique como Fixer?
4. **¿Foto y "identidad verificada" visibles para el cliente?** Propuesta: sí, para que sepa quién llega.
5. **Relación laboral:** ¿son empleados, contratistas o independientes? Esto cambia contratos, pagos y responsabilidad.
6. **Materiales:** ¿quién pone los productos de limpieza, el cliente o el personal? ¿Cambia el precio?
7. **Disponibilidad:**
   - ¿el personal elige sus horarios y zonas?
   - ¿o Fixer asigna?
   - ¿puede rechazar un servicio?

## 8. Procedimientos del equipo

1. **¿Quiénes usan el panel y con qué permisos?** Por ejemplo: administrador, agentes, finanzas.
2. **¿El equipo crea solicitudes a nombre del cliente** cuando llama por teléfono? Propuesta: sí, desde el panel.
3. **Llamada de cierre:** ¿siempre, o solo si la evaluación es baja?
   - Hoy: el panel avisa al equipo cuando la calificación es de 3 estrellas o menos, hasta que registra la llamada.
4. **¿Qué reportes necesita ver Edgar?** Por ejemplo: ingresos, servicios por día, reclamos, calificación promedio, personal más solicitado.

5. **¿Qué etiquetas ofrecemos al calificar?**
   - Hoy: Puntual, Muy limpia, Amable, Cuidadosa y Ordenada.
   - El personal ve su promedio y las etiquetas que más se repiten, nunca quién puso qué ni los comentarios. ¿Le parece?

## 9. Datos y legal

1. **Aviso de privacidad y términos:**
   - ¿quién los redacta y revisa (asesor legal)?
   - hoy usamos los de fixer.gt.
2. **¿Cuánto tiempo guardamos fotos, comprobantes y DPI?**
   - Propuesta: fotos 30 días si no hay reclamo, DPI 30 días.
   - Comprobantes, según la ley contable.
3. **¿Seguro o garantía** por daños durante el servicio?

## 10. Lanzamiento

1. **¿Fecha objetivo para clientes reales?**
2. **¿Piloto cerrado** con pocos clientes y personal conocido, o abierto?
3. **¿Dominio?** ¿fixer.gt para todo?
4. **¿Presupuesto mensual** para servicios externos? Por ejemplo: base de datos, mensajes de WhatsApp o SMS, mapas, almacenamiento de fotos.

## 11. «Fixer elige», «Con ofertas» y pedir en 1 toque

1. **¿Qué modos lanzamos?** Propuesta: los dos; «Fixer elige» como predeterminado.
2. **«Fixer elige»: ¿cuánto tiempo tiene la persona para aceptar?** Propuesta: 60 minutos; si no responde o no puede, se ofrece a la siguiente (hasta 3) y luego vuelve al equipo.
3. **¿Ofrecemos solos o el equipo da el clic?** Propuesta: el equipo da el clic al inicio; después, automático.
4. **«Con ofertas»: ¿cuánto tiempo recibe ofertas y cuánto vale cada una?** Propuesta: 24 horas la publicación y 12 horas cada oferta.
5. **¿Límites de ofertas?** Propuesta: 2 por persona (contando las retiradas) y 8 por trabajo.
6. **¿Precio mínimo y máximo de una oferta?** Propuesta: entre Q150 y Q5,000.
7. **¿Comisión de Fixer en «Con ofertas»?** Propuesta: 15 % de la oferta; la persona ve cuánto recibe antes de mandarla.
8. **Si nadie oferta a tiempo:** ¿avisamos al equipo o pasa sola a «Fixer elige»? Propuesta: avisar al equipo.
9. **¿El cliente puede pedir otra persona?** Propuesta: sí, con motivo, antes de que salga hacia su casa.
10. **Limpiezas fijas:** ¿descuento por repetir cada semana o cada 15 días? Hoy: sin descuento.
11. **¿Cuántas favoritas puede guardar un cliente?** Propuesta: 5.

## 12. Día a día del personal

1. **¿Qué comisión cobra Fixer en «Fixer elige»?** Propuesta: la misma que en «Con ofertas» (15 %). La persona ve cuánto recibe en sus ganancias.
2. **¿La propina es completa para la persona?** Propuesta: sí, 100 %.
3. **¿Cuándo y cómo se le paga?** ¿Cada semana, cada 15 días? ¿Transferencia o efectivo?
4. **Si nunca llenó su disponibilidad, ¿qué suponemos?** Propuesta: lunes a sábado, mañana y tarde, en los municipios de su ficha.
5. **¿Puede pausar sus trabajos cuando quiera?** Propuesta: sí; en pausa no recibe ofrecimientos ni ve «Trabajos cerca». Lo ya asignado sigue en pie.
6. **¿Ve los comentarios de sus clientes?** Propuesta: sí, los últimos 5, con nombre de pila y municipio, sin teléfono.

## 13. Operación del equipo

1. **¿Qué pesa más al sugerir a quién asignar?** Propuesta: requisitos primero (trabaja ese día, turno y municipio, y no tiene otro servicio a esa hora); luego favorita del cliente (+50), calificación (+10 por estrella) y se resta por cada servicio que ya tiene ese día (−8).
2. **A quien aún no tiene calificaciones, ¿cuántas estrellas le contamos?** Propuesta: 3, para que entre a rotar sin pasar por encima de las mejor calificadas.
3. **¿Quién del equipo puede ver la ficha completa del cliente?** Propuesta: agentes y administradores; sin dirección exacta en la ficha (se ve en cada solicitud y queda en la bitácora).
4. **¿Qué reportes necesita ver cada semana?** Hoy: ingresos, servicios, cancelaciones, reclamos, calificación promedio y tiempo hasta asignar.

---

**Lo que no necesita a Edgar** porque es de plataforma ya está aplicado o propuesto en el plan técnico:

- acceso con teléfono + código, sin contraseñas;
- bitácora que no se puede editar;
- códigos fuera de la bitácora;
- datos mínimos;
- copia de seguridad de la base.
