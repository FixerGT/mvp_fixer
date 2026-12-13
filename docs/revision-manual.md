# Qué revisar a mano

Rama de trabajo apilada: `feat/reglas-bc` → `feat/contrato-api-bc` → `feat/ux-cliente` → `feat/ux-equipo-personal` → `feat/sitio-publico-seo` → `feat/seguridad`. Nada está publicado ni desplegado.

## Cliente (`/solicitar`, `/s/<enlace>`, `/mi-hogar`)
1. Pedir limpieza: el total se ve en vivo (paquete, patio, mascotas, domingo +48 h). Solo se paga con tarjeta, sin recargo.
2. Casa de dos niveles: solo Esencial, con aviso de revisión.
3. Esencial: elegir 1 persona (jornada) o 2 personas (medio turno).
4. Seguimiento: estado del pago, botón al enlace, usar saldo, factura.
5. Cancelar: se ven los montos exactos y, con 24 h o más, se elige reembolso o crédito.
6. Después del servicio: repaso, daño y pérdida con fotos (dentro de 48 h).
7. `/mi-hogar/saldo`: saldo a favor, datos de factura (NIT) y quejas.

## Equipo (`/panel`)
1. Detalle de solicitud: pegar enlace de pago, marcar pagado, reembolsar, emitir factura.
2. `/panel/tarifario`, `/cobertura`, `/quejas`, `/facturas`, `/liquidaciones`.
3. Ajustes: pago al personal.
4. Postulaciones: checklist de 7 puntos; sin los 7 aprobados no se puede aprobar.

## Personal (`/proveedor`)
1. Servicio: avisar retraso, nadie abre, riesgo, retirarse por seguridad.
2. Ganancias: mis liquidaciones.

## Sitio público
`/precios`, `/preguntas`, `/garantia`, `/politicas`, `/cobertura` (lista de espera), `/nosotros`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`. Lighthouse móvil (Accesibilidad, Buenas prácticas, SEO): 100 en `/`, `/precios` y `/cobertura`. Rendimiento no se midió.

## Seguridad
Descargar mis datos y borrar mi cuenta (API lista: `/v1/cuenta/exportar` y `/v1/cuenta/borrar`; falta el botón en la web). Puertas de prueba con límite de 10 intentos por 15 min y 404 en producción.

## WhatsApp y Sofía (PT 7)
Todo se probó con un Meta falso y un modelo simulado: **nada se ha probado con Meta ni con un modelo reales.**
1. `/ingresar` → «Entrar con WhatsApp» (solo con la API real y WhatsApp configurado): abre `wa.me` con la frase, escribes desde el mismo número y entras solo. Con otro número no entra.
2. `/panel/conversaciones`: ver, tomar, responder, devolver a Sofía y cerrar. Fuera de las 24 h la respuesta sale con plantilla.
3. Equipo: Ajustes de cuenta → «Segundo paso al entrar» (autenticador). Con él activo, entrar pide también el código del autenticador.
4. Mis datos → «Descargar mis datos» y «Borrar mi cuenta».
5. Evals de Sofía: `pnpm --filter @fixer/api sofia:eval` solo estima el costo; con `--confirmo` llama al modelo (**cuesta dinero: pídelo tú**).

## Infraestructura (PT 8)
`docs/operacion/infraestructura.md` y `restauracion.md`. Probado en local con Docker: imágenes, compose de staging, respaldo cifrado y restauración. **No probado:** HTTPS con dominio real, R2, `provisionar-vps.sh` en un servidor limpio, restauración desde R2.

## Salida (PT 9)
Textos legales reescritos desde las políticas (quedan 4 puntos «Pendiente de confirmar con FIXER» para el abogado). Guías: `docs/operacion/guia-diaria.md`, `lista-de-salida.md`, `cambio-desde-fixer-gt.md`. Carga: `infra/k6/escenarios.js` (probado 50 usuarios/90 s contra la API local con PGlite: p95 < 180 ms, 0 % de errores; **falta correrlo 10 min contra el staging real con Postgres**).

## Todavía NO está hecho o es un atajo conocido
- **9 e2e siguen fallando** (guiones con textos o reglas viejas; ver abajo). No son fallos de seguridad.
- El asistente `/solicitar` sigue en 4 pasos (no los 5 del plan) y el flujo viejo del comprobante coexiste con el pago por enlace para solicitudes anteriores.
- El enlace de reservar de Sofía lleva a `/solicitar` sin datos precargados.
- Las imágenes que mandan por WhatsApp no se guardan: Sofía avisa y pasa la conversación al equipo.
- El segundo paso es opcional hasta que cada persona lo activa; no es obligatorio para administración.
- El modo «Con ofertas» sigue encendido en el pedido (el e2e quedó en `fixme`: choca con el precio fijo).
- Sin Sentry, sin `LISTEN/NOTIFY`, `app.ts` sin partir, hora adicional en domingo y pago al personal siguen como `PENDIENTE de Edgar`.
- CSP sin nonce (con `unsafe-inline` para scripts): el nonce rompe el prerenderizado parcial.
- Rendimiento de Lighthouse (100) sin medir; el job de CI lo exige y fallará si no se llega.
- Pendientes de Edgar: ver `docs/preguntas-para-edgar.md` y `docs/operacion/lista-de-salida.md`.

## Estado de las pruebas automáticas (2026-12-13)
- Unitarias y de contrato: domain 545, data 145, web 220, api 167. Lint, typecheck y `pnpm build` de la web: en verde.
- **axe (accesibilidad), 8 pruebas: pasan.** Cubren todas las rutas públicas en 5 anchos (con contraste de color) y las de cliente, equipo y personal. Salieron y se corrigieron: etiquetas distintas del texto visible y dos regiones con scroll sin foco por teclado.
- **e2e chromium (suite completa): 41 pasaban, 16 fallaban antes de los últimos arreglos.** Se reescribió el flujo al modelo nuevo (precio automático, enlace de pago, zona 10, 4 h del Express). Ya pasan: flujo cliente→equipo→personal, modos, entrada por rol y el resto. **Siguen fallando 9** (a revisar con el código en la mano): `autoservicio` ×2 (cargo de cancelación y propina), `demo`, `entrada-por-rol` (crear cuenta), `equipo-operacion` (calendario por asignar), `estado-landing`, `postulacion` (aprobación con checklist), `ventana-auto`, `verificacion-sin-cliente`/`chat` (no re-verificados).
