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

## Todavía NO está hecho
- **PT 7 Sofía / WhatsApp**: webhook de Meta, entrada por WhatsApp, agente con LLM, bandeja `/panel/conversaciones`. Los evals de LLM cuestan dinero y piden tu aprobación.
- **PT 8 infraestructura**: Docker, Caddy, respaldos cifrados, CI con e2e y Lighthouse.
- **PT 9**: textos legales finales (abogado), k6, axe en todas las rutas.
- TOTP para el equipo; botones de exportar/borrar cuenta en la web.
- CSP sin nonce (con `unsafe-inline` para scripts): el nonce rompe el prerenderizado parcial. Decisión pendiente si quieres endurecerla.
- Pendientes de Edgar: ver `docs/preguntas-para-edgar.md`.

## Estado de las pruebas automáticas
- Unitarias y de contrato: domain 522, data 145, web 213, api 84, todas pasan. Lint y typecheck en verde; `pnpm build` de la web pasa.
- **e2e (Playwright, chromium): 35 pasan, 19 fallan.** Causa común: el asistente `/solicitar` cambió (casilla de patio duplicada con el adicional, precio automático, solo tarjeta) y los guiones viejos siguen esperando el flujo anterior (cotización manual, comprobante, aprobar postulación sin checklist). Hay que reescribirlos; no está hecho.
