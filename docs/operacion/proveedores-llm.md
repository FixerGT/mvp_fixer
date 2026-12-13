# Proveedores de modelo de Sofía

Sofía no depende de un solo proveedor. La cadena se configura con `SOFIA_LLM_CADENA` (JSON): una lista
ordenada, la primera entrada es la principal y las demás son respaldo. Cambiar de proveedor o de modelo es
cambiar esa variable, no código.

```json
[
  { "id": "anthropic-principal", "adaptador": "anthropic", "modelo": "<modelo>", "claveEnv": "ANTHROPIC_API_KEY",
    "precioEntradaUsdMtok": 0, "precioSalidaUsdMtok": 0, "activo": true },
  { "id": "respaldo", "adaptador": "openai-compatible", "modelo": "<modelo>", "baseUrl": "https://…/v1",
    "claveEnv": "OTRO_API_KEY", "precioEntradaUsdMtok": 0, "precioSalidaUsdMtok": 0, "activo": true }
]
```

- `precioEntradaUsdMtok` y `precioSalidaUsdMtok` son dólares por millón de tokens. **Se copian de la página
  oficial de precios de cada proveedor el día que se configura**; el código no los trae para no desfasarse.
  Con ellos se calcula el costo de cada respuesta (`sofia_mensajes.costo_micro_usd`) y el corte diario.
- La clave nunca va en el JSON: `claveEnv` es el **nombre** de la variable de entorno donde vive.

## Cómo se elige y se cambia

1. **No se decide por intuición.** Se corre el set de evaluación (45 casos en
   `apps/api/src/sofia/evals/casos.ts`) contra cada proveedor:
   `pnpm --filter @fixer/api sofia:eval` primero muestra el costo estimado y **no llama a ningún modelo**;
   `-- --confirmo` lo ejecuta de verdad (cuesta dinero; solo con aprobación de quien paga).
2. Un proveedor **solo entra a la cadena si pasa el 95 %** de los casos. El resultado queda en una tabla:
   aciertos por categoría, precios inventados que la guarda tuvo que corregir, latencia p95 y costo por caso.
3. Antes de activar un proveedor nuevo del tipo `openai-compatible`, se prueba con una conversación real:
   cada uno tiene detalles propios (por ejemplo, cómo se llama el tope de tokens o cómo cuenta la caché).

## Qué pasa cuando uno falla

La cadena pasa al siguiente si hay tiempo agotado, límite de peticiones (429), error del servidor (5xx),
rechazo del modelo, salida inválida o una herramienta con argumentos que no validan. Un proveedor con **3
fallos seguidos se aparta 2 minutos**; después se prueba con una sola llamada. El historial y las
herramientas son los mismos para todos, así que cambiar a media conversación no pierde contexto.

Si **toda** la cadena falla, Sofía responde «Déjeme confirmarlo con el equipo y le escribo en breve» y pasa
la conversación a una persona.

## Lo que no cambia con el proveedor

Esto es lo que hace segura la intercambiabilidad: un modelo más débil no puede dañar más que uno fuerte.

- Los precios salen de la herramienta `cotizar_limpieza` (el dominio). Un monto que no salió de ahí se
  reemplaza por el enlace para cotizar.
- La autorización va en código: cada herramienta recibe quién escribe y solo trabaja con lo suyo.
- Los filtros de entrada y salida (`packages/domain/src/sofia/guardas.ts`) se aplican a cualquier salida:
  enlaces fuera de `FIXER_DOMINIOS_PERMITIDOS`, teléfonos distintos al oficial, cuentas bancarias, más de
  1,200 caracteres.
- Máximo 4 llamadas a herramientas por mensaje.

## Privacidad

A cualquier proveedor solo llegan el **nombre de pila**, ids internos y el texto del cliente (saneado). Nunca
teléfono, dirección, DPI ni NIT. Aun así, cada proveedor recibe lo que la persona escribe, así que antes de
activarlo se anota aquí:

| Proveedor | Dónde procesa los datos | Cuánto los guarda | Decisión |
| --- | --- | --- | --- |
| _(se llena al configurar cada uno)_ | | | |

Los proveedores con servidores en China **no se activan por defecto**; se decide por escrito con Edgar.

## Presupuesto y apagado

- `SOFIA_PRESUPUESTO_DIARIO_USD` (por defecto 5): al pasarse, todo va a una persona del equipo.
- `SOFIA_MAX_MENSAJES_DIA_POR_CONTACTO` (por defecto 60) y 30 mensajes por hora por número.
- `SOFIA_ACTIVA=0` apaga a Sofía sin tocar el webhook: los mensajes se guardan y el equipo los ve.
