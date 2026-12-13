# Lista de salida

Marcar todo antes de cambiar desde fixer.gt. **Nada de esto se hace sin el OK explícito de Edgar** (compras,
DNS, números de WhatsApp, producción).

## Negocio y legal (los pone Edgar, con su abogado y su contador)

- [ ] Textos legales revisados por un abogado (`/terminos` y `/privacidad`; quedan 4 puntos «Pendiente de confirmar con FIXER»).
- [ ] Plazo de conservación de facturas y datos (lo define el abogado) y jurisdicción.
- [ ] Qué regla manda: retracto de 5 días hábiles o cancelación con menos de 24 horas.
- [ ] Certificador de facturas FEL elegido y su portal listo. Cuentas del contador.
- [ ] Pasarela de pago elegida. Mientras tanto se usa el enlace manual: ¿quién genera los enlaces y en qué horario?
- [ ] **Montos de pago al personal** por paquete, adicional y domingo (Ajustes → Pago al personal). Sin ellos no se pueden aprobar liquidaciones.
- [ ] Qué parte del cargo tardío recibe el personal, y qué cobra quien se retira por seguridad.
- [ ] Horario de atención para los plazos (hoy: lunes a sábado, 8 a 17).
- [ ] Sofía: tratar de **usted** o de **tú**, y qué modelo usar (se decide con los evals).
- [ ] Datos de fixer.gt que se quieran importar (clientes, historial), si los hay.

## Servidor y seguridad

- [ ] Servidor comprado (etapa 1) y `infra/scripts/provisionar-vps.sh` corrido; entrada como `fixer` comprobada.
- [ ] `infra/.env` lleno con secretos nuevos (nada reutilizado de pruebas): `docs/operacion/secretos.md`.
- [ ] Dominio apuntando al servidor; HTTPS automático funcionando.
- [ ] `FIXER_ENTORNO=produccion`; `FIXER_CODIGO_EN_PANTALLA` apagado; las rutas de prueba (`/api/demo`, `/api/piloto`) responden 404.
- [ ] Segundo paso (TOTP) activado para **todas** las cuentas de administración.
- [ ] Bucket(s) de R2 privados; llaves con permiso mínimo.
- [ ] **Respaldo a R2 hecho, el local borrado y restaurado desde R2** con éxito (ensayo completo).
- [ ] Monitor externo vigilando `/v1/salud` y `/v1/salud/trabajador`.
- [ ] `pnpm audit --prod` sin vulnerabilidades altas el día de la salida.

## WhatsApp y Sofía

- [ ] Acceso de administrador al Business Manager de Manos Expertas; el número 3000-3380 está en **su** cuenta de WhatsApp Business.
- [ ] App de Meta «Fixer» creada, usuario del sistema y token permanente; secretos en el servidor.
- [ ] Las 15 plantillas de `docs/whatsapp/plantillas.md` creadas y **aprobadas** por Meta.
- [ ] Probado con el **número de prueba** de Meta y con 3 números internos (entrada por frase, avisos, Sofía, pase al equipo).
- [ ] Evals de Sofía corridos (con aprobación del costo) y el proveedor elegido pasó el 95 %. Tabla guardada.
- [ ] Presupuesto diario de Sofía fijado; `SOFIA_ACTIVA=1`.
- [ ] Proveedor(es) de modelo anotados en `docs/operacion/proveedores-llm.md` (dónde procesan y cuánto guardan).

## Calidad

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` en verde.
- [ ] e2e en modo mock y en modo http en verde.
- [ ] Lighthouse: 100 en las cuatro categorías en las páginas públicas (móvil y escritorio). Informe guardado.
- [ ] axe sin violaciones en todas las rutas.
- [ ] Prueba de carga (`infra/k6/escenarios.js`) contra el **staging real** (no solo local): p95 < 500 ms y 0 % de errores.
- [ ] Recorrido a mano de principio a fin (`docs/revision-manual.md`).

## El día del cambio

Ver `docs/operacion/cambio-desde-fixer-gt.md`.
