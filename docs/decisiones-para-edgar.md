# Decisiones para Edgar

Estas reglas del negocio las decide Edgar. Para cada una hay opciones, sus pros y contras, y lo que mejor funciona para la operación. Todo es configurable: cambiarlo no requiere rehacer pantallas.

Lo que la demo hace hoy está marcado con **(demo)**.

---

## 1. ¿Cuándo paga el cliente?

| Opción | A favor | En contra |
| --- | --- | --- |
| **Antes de asignar** (demo) | No se mueve personal sin pago, y no hay cobros pendientes después del servicio. | Más fricción para el cliente nuevo, que todavía no confía. |
| Después del servicio, antes de cerrar | Menos fricción, y el cliente paga lo que ya vio. | Riesgo de no pago, y el equipo tiene que perseguir cobros. |
| Anticipo + saldo | Equilibrio entre riesgo y confianza. | Dos comprobantes por servicio y más trabajo de verificación. |

**Sugerencia:** antes de asignar para clientes nuevos. Después del servicio solo para clientes con buen historial (eso sería una regla adicional).

## 2. ¿Qué se exige para cerrar un servicio?

- **Llamada de cierre + pago verificado (demo).** Así se asegura la calidad y el cobro.
- Solo la llamada. Es más rápido, pero el cobro queda fuera del cierre.
- Que la evaluación del cliente reemplace la llamada. Escala mejor, pero muchos clientes no evalúan.

**Sugerencia:** mantener la llamada al inicio, mientras se aprende. Cuando haya volumen, pasar a una evaluación con llamada solo si la nota es baja.

## 3. Cancelación

- Hoy se puede cancelar antes de "en curso", con motivo obligatorio.
- Falta definir:
  - ¿hay cargo por cancelar tarde (por ejemplo, menos de 24 h)?
  - ¿se devuelve el pago completo?
  - ¿quién puede cancelar (cliente, equipo o ambos)?

## 4. ¿Cómo confirmamos que llegó la persona correcta y que el cliente estaba?

| Opción | A favor | En contra |
| --- | --- | --- |
| **QR que muestra el cliente + PIN de respaldo** (demo) | Prueba tres cosas a la vez: llegó, es la persona asignada y el cliente estaba. No depende del GPS, y el PIN sirve si la cámara falla. | El cliente tiene que tener su teléfono a mano. |
| Solo PIN | Más simple: se dicta en voz alta. | Más fácil de pasar por teléfono a alguien que no está en la casa. |
| Ubicación GPS del personal | No le pide nada al cliente. | No prueba que el cliente estaba, se puede falsear, y guardar ubicaciones es dato sensible. |
| Foto en la puerta | Queda evidencia visual. | Es invasivo y guarda fotos de la casa del cliente. |

**Sugerencia:** QR + PIN (demo). Además:

- el código solo sirve el día del servicio;
- se bloquea tras 5 intentos fallidos;
- el equipo puede registrar la llegada a mano con un motivo, que queda en la bitácora;
- el equipo nunca ve el código, así nadie puede marcar una llegada falsa desde la oficina.

**Falta decidir:** ¿qué pasa si el cliente no está en casa? ¿Se cobra la visita? ¿Cuánto espera el personal?

## 5. ¿Cómo sabemos que la dirección existe?

| Opción | A favor | En contra |
| --- | --- | --- |
| **Llamada del equipo** (demo) | Confirma la dirección, las referencias y que el cliente es real. | Toma tiempo del equipo. |
| **Foto de la fachada por WhatsApp** (demo) | Rápido, y le sirve al personal para reconocer la casa. | Es una foto de la casa: hay que guardarla con cuidado o no guardarla. |
| Pin en el mapa al registrar | Le ayuda al personal a llegar. | No prueba que la casa exista ni que sea del cliente. |
| Servicio anterior | No hay que volver a verificar. | Solo sirve para clientes que ya tuvieron un servicio. |

**Sugerencia:**

- verificar una vez por dirección, no en cada servicio;
- no se asigna personal a una dirección sin verificar (configurable);
- si el cliente cambia la dirección, se vuelve a verificar.

## 6. Tamaño de la casa (m²)

**Para qué serviría:**

- estimar la duración y el precio;
- decidir si van una o dos personas.

**El problema con los m² exactos:**

- casi nadie los sabe;
- un número inventado da cotizaciones malas;
- y es un dato más que pedir.

| Opción | A favor | En contra |
| --- | --- | --- |
| No pedirlo | Formulario más corto. | Menos precisión al cotizar. |
| **Rangos opcionales** (demo): hasta 60, 60–120, 120–200, más de 200 m² | Fácil de responder; ayuda sin obligar. | Sigue siendo aproximado. |
| m² exactos obligatorios | Más precisión en teoría. | El cliente adivina, y es más fricción. |

**Sugerencia:**

- usar rangos opcionales;
- seguir cotizando por habitaciones, baños y niveles, que la gente sí sabe;
- revisar con datos reales si el rango mejora la cotización.

**Cómo se trata el dato:**

- se guarda con la dirección, no con la persona;
- lo ven el cliente y el equipo, no el personal;
- se muestra en "Mis datos" con su motivo.

## 7. Datos del personal

- **Ya se guardan:** nombre, teléfono, municipios donde trabaja y si está activo.
- **Falta definir:**
  - ¿foto para que el cliente la reconozca? (Sugerencia: sí.)
  - ¿DPI y antecedentes penales? Eso implica dónde se guardan y quién los ve.
  - ¿experiencia y referencias?
  - ¿disponibilidad semanal?
- **Lo que ve el personal del cliente:** nombre de pila, dirección y detalles de la casa, solo de sus servicios. Nunca el teléfono: el contacto pasa por Fixer.

## 8. WhatsApp

| Opción | A favor | En contra |
| --- | --- | --- |
| **Botón con mensaje listo** (demo) | Gratis e inmediato. | Fixer no puede escribir primero ni mandar códigos automáticos. |
| WhatsApp Business API | Códigos de acceso, avisos de "Rosa va en camino" y recordatorios automáticos. | Costo por conversación, aprobación de Meta y plantillas aprobadas. |

**Sugerencia:**

- la API es necesaria para mandar el código de acceso en producción;
- mientras tanto, se puede mandar el código por SMS.

---

## Lo que es plataforma, no negocio (ya aplicado)

- El cliente entra con teléfono + código, sin contraseñas.
- El código es de un solo uso, vence en 10 minutos y admite 5 intentos.
- Cada acción queda en una bitácora que no se puede editar.
- Los secretos (QR, PIN y códigos de acceso) nunca quedan en la bitácora.
- Solo se piden los datos necesarios, y "Mis datos" explica cada uno.
