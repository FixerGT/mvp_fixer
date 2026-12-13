# Plantillas de WhatsApp

Meta solo deja escribir a una persona con texto libre durante las **24 horas siguientes a su último
mensaje**. Fuera de esa ventana hay que usar una **plantilla aprobada**. Fixer usa:

- **Texto libre** cuando la persona nos escribió hace menos de 24 horas (respuestas de Sofía y del equipo,
  y avisos que caen dentro de la ventana). No cuesta plantilla.
- **Plantilla** en los demás casos (avisos que salen por sí solos, como «va en camino» o el recordatorio).

El envío lo decide `apps/api/src/whatsapp/enviador-avisos.ts`; los nombres están en
`apps/api/src/whatsapp/plantillas.ts`.

> **Estado: ninguna está creada ni aprobada todavía.** Hay que crearlas en el Administrador de WhatsApp
> del negocio de Edgar (Business Manager) con el mismo nombre que aparece abajo, idioma **Español (`es`)**.
> Los precios por mensaje y la categoría que Meta cobra se confirman en su tabla oficial vigente.

## Cómo están hechas

Todas las de categoría **utilidad** llevan una sola variable, `{{1}}`: el texto del aviso, que ya armó el
dominio (así los textos viven en un solo lugar y no se desfasan de la plantilla). El texto fijo da el contexto
que Meta pide para aprobarlas.

> Mensaje de Fixer: {{1}}
>
> Si necesitas algo, responde a este mensaje.

Meta no acepta saltos de línea, tabulaciones ni más de 4 espacios seguidos dentro de una variable, ni más
de 1,024 caracteres en total: `variableDePlantilla()` lo limpia y recorta.

## Lista

| Nombre | Categoría | Cuándo sale | Ejemplo de `{{1}}` |
| --- | --- | --- | --- |
| `codigo_acceso` | Autenticación | Código de respaldo para entrar (cuando la persona no puede escribirnos primero). Lleva el botón «Copiar código». | `482913` |
| `cotizacion_lista` | Utilidad | El equipo cotizó un servicio que necesita revisión. | Tu cotización del servicio FX-0123 está lista: Q736. Revísala y acéptala en Fixer. |
| `persona_asignada` | Utilidad | Ya hay persona asignada. | Ya asignamos a Rosa a tu servicio FX-0123. |
| `servicio_nuevo` | Utilidad | Servicio nuevo para el personal. | Tienes un servicio nuevo el miércoles 2 de diciembre. |
| `en_camino` | Utilidad | La persona va hacia la casa. | Rosa va en camino a tu casa. |
| `todo_bien` | Utilidad | Después del servicio: ¿todo bien? | ¿Todo bien con tu servicio FX-0123? Tienes 48 horas para avisarnos si algo no quedó. |
| `enlace_pago` | Utilidad | El equipo mandó el enlace de pago con tarjeta. | Tu reserva FX-0123 está lista. Paga con tarjeta aquí: https://… Queda confirmada al pagar. |
| `pago_recibido` | Utilidad | Se confirmó el pago. | Recibimos tu pago del servicio FX-0123. |
| `recordatorio_servicio` | Utilidad | 24 horas antes del servicio. | Mañana es tu servicio FX-0123. Ten lista la entrada y a la persona que abre. |
| `retraso_personal` | Utilidad | La persona avisó que llega tarde. | Rosa se retrasa unos 20 minutos por tráfico. |
| `garantia_respuesta` | Utilidad | El equipo respondió a un repaso, daño o queja. | Revisamos tu reporte del servicio FX-0123. Entra a Fixer para ver la respuesta. |
| `credito_disponible` | Utilidad | Se acreditó saldo a favor. | Tienes Q150 de saldo a favor. Úsalo en tu próxima reserva. |
| `liquidacion_lista` | Utilidad | Liquidación semanal lista (personal). | Tu liquidación de la semana ya está lista. |
| `zona_disponible` | Utilidad | Ya llegamos a una zona de la lista de espera. | Ya llegamos a tu zona. Reserva tu limpieza en Fixer. |
| `respuesta_equipo` | Utilidad | Una persona del equipo responde fuera de las 24 horas desde el panel. | Con gusto te ayudamos. ¿Podemos llamarte hoy? |

## Antes del cambio desde Botpress

1. Crear las 15 plantillas y esperar su aprobación (suele tardar desde minutos hasta un par de días).
2. Probarlas con el **número de prueba** de Meta y tres números internos.
3. Confirmar con la tabla oficial de Meta cuánto cuesta cada categoría y fijar el presupuesto.
4. Solo entonces poner la URL del webhook del número apuntando a `https://<dominio>/v1/whatsapp/webhook`
   (la URL de Botpress se conserva 30 días para poder volver).
