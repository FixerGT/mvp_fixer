# Cambio desde fixer.gt

El cambio se hace por pasos y **cada uno se puede deshacer**. Hasta el último paso, fixer.gt sigue funcionando
como hoy. No se empieza sin la lista de salida completa (`docs/operacion/lista-de-salida.md`) y el OK de Edgar.

## Antes (días antes)

1. Subir el **TTL del DNS** de fixer.gt a 300 segundos (5 minutos) con 24 horas de anticipación: así el cambio
   y el regreso, si hace falta, tardan minutos y no horas.
2. Dejar el sitio nuevo funcionando en su dirección temporal y recorrerlo completo.
3. Si hay datos que importar, hacerlo ahora en el servidor nuevo y revisarlos (ver abajo).
4. Avisar al equipo la fecha y la hora, y que durante el cambio no se tomen pedidos por el sitio viejo.

## El cambio de DNS

1. Anotar los registros actuales de fixer.gt (captura de pantalla) para poder regresar.
2. Cambiar los registros `A` (y `AAAA` si hay) de `fixer.gt` y de `www` hacia el servidor nuevo.
3. Esperar a que Caddy saque el certificado (la primera visita lo dispara) y comprobar:
   `https://fixer.gt`, `/precios`, `/robots.txt`, `/llms.txt`, `/v1/salud`.
4. **Deshacer:** volver a poner los registros anotados. Con TTL de 5 minutos, queda como antes en minutos.

## El cambio de WhatsApp (de Botpress a Sofía)

Solo cuando las plantillas están aprobadas y todo se probó con el número de prueba:

1. En Meta, suscribir la app a la cuenta de WhatsApp Business (WABA) del negocio.
2. Poner la URL del webhook del número en `https://fixer.gt/v1/whatsapp/webhook` con el token de verificación
   (`META_WEBHOOK_VERIFY_TOKEN`). Meta la verifica sola.
3. Escribir al número desde **tres teléfonos internos**: una pregunta de precio, una frase de entrada, un enojo
   (debe pasar al equipo) y un dato de otro cliente (debe negarse).
4. Apagar Botpress.
5. **Deshacer:** volver a poner en Meta la URL de webhook de Botpress, que se conserva **30 días**. Sofía se
   apaga con `SOFIA_ACTIVA=0`.

Un número tiene **un solo receptor de webhook**: mientras Sofía lo tenga, Botpress no recibe nada, y al revés.

## Importar datos de fixer.gt (si Edgar los entrega)

Hoy no hay importación hecha: no se sabe qué datos guarda fixer.gt. Si los hay:

1. Pedir a Edgar la exportación (clientes con nombre y teléfono, historial de servicios).
2. Importar solo lo que la persona haya aceptado que se guarde, y con una nota de que viene del sitio anterior.
3. Probar con 5 registros reales antes de importar todo.

## Después

- Primeras 48 horas: mirar `Conversaciones`, `Quejas` y los registros cada pocas horas.
- Mantener fixer.gt viejo respaldado (no borrarlo) al menos 30 días.
- Volver a poner el TTL del DNS en su valor normal pasados 7 días sin problemas.
