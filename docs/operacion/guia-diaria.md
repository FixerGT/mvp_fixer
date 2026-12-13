# Guía diaria del equipo

Qué se hace cada día y cada lunes. El panel está en `/panel` (se entra con el teléfono, un código y, en la
administración, el segundo paso).

## Cada mañana (15 minutos)

1. **Conversaciones** (`/panel/conversaciones`): mira las que dicen «Espera al equipo». Son personas que Sofía
   pasó a una persona (molestas, con una duda fuera de la limpieza, o porque el modelo falló). Toma la
   conversación, responde y, cuando termines, **devuélvela a Sofía** o ciérrala. Dentro de las 24 horas desde
   su último mensaje respondes con texto libre; después, sale con una plantilla.
2. **Bandeja de solicitudes**: filtra por:
   - **Falta el enlace de pago**: pega el enlace que generaste en el portal de la pasarela. Le llega a la
     persona por WhatsApp.
   - **Falta el pago**: reservas que ya tienen enlace pero no pagaron. Si pasó un día, escríbele.
   - **Requiere cotización**: casas de dos niveles o trabajos que no caben en el turno. Cotiza (puedes
     agregar «Hora adicional») y la persona acepta.
   - **Repaso, daño o queja con plazo por vencer**: los plazos en rojo vencen hoy.
3. **Quejas** (`/panel/quejas`): confirmar de recibido dentro de **1 día hábil** y resolver dentro de **5**.
4. **Facturas** (`/panel/facturas`): emite en el portal de tu certificador FEL las que estén pendientes y
   registra serie, número y UUID.
5. **Postulaciones**: revisa el checklist de verificación (DPI, antecedentes penales y policíacos, 2
   referencias, prueba práctica, contrato civil y gafete). Solo se aprueba con los 7 puntos aprobados.

## Durante el día

- Un servicio sin persona asignada que ya tiene el pago: **asígnalo** (si es «Esencial rápido» con 2 personas,
  asigna las dos).
- Si la persona avisa que no puede abrir nadie («sin acceso»), el equipo **confirma** el caso después de que
  hubo 2 intentos de contacto y pasaron 20 minutos del inicio del turno.
- Si Fixer cancela, o la persona llegó más de 30 minutos tarde sin avisar, la persona elige entre reembolso
  total o 10 % de descuento; tú solo registras el reembolso si eligió eso.
- Un daño o repaso: el repaso se programa dentro de las siguientes 72 horas; los daños se resuelven hasta
  **Q1,000** por servicio (reparar, reponer o pagar).

## Cada lunes

1. **Liquidaciones** (`/panel/liquidaciones`): el sistema deja en borrador, a las 06:00, la liquidación de
   la semana anterior de cada persona. Revisa, **aprueba** y, cuando pagues, **marca como pagada** con la
   referencia. No se puede aprobar si falta algún monto en **Ajustes → Pago al personal**.
2. Revisa que el **respaldo** de la noche salió bien: `docker compose … logs` o la tabla `trabajos`.
3. Primer lunes del mes: **ensayo de restauración** (`docs/operacion/restauracion.md`).

## Cuando algo falla

| Síntoma | Qué mirar |
| --- | --- |
| Los avisos de WhatsApp no salen | `GET /v1/salud/trabajador` (debe dar 200). Si da 503, el trabajador se cayó: `docker compose … restart trabajador`. |
| Sofía no contesta | ¿`SOFIA_ACTIVA=1`? ¿Se agotó el presupuesto del día? (Mira «Aviso automático» en la conversación.) |
| Nadie puede entrar | `GET /v1/salud` → si la base no contesta, revisa Postgres y el espacio en disco. |
| Un cliente no recibe el código | Entra por WhatsApp (escribirnos la frase) o pídele que use el código; revisa la bandeja de avisos. |
| Hay que apagar a Sofía ya | `SOFIA_ACTIVA=0` y reinicia la API: los mensajes se siguen guardando y los ves en Conversaciones. |
