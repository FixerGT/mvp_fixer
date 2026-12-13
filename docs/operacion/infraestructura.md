# Infraestructura

Un solo servidor con Docker Compose. Todo el código que levanta el servicio vive en `infra/`.

```
Internet ──► Caddy (80/443, HTTPS automático)
              ├─ /v1/*  ──► api        (Hono, Node 22)  ──┐
              └─ el resto ─► web        (Next.js)           ├─► postgres 16 (red interna, sin puertos al exterior)
                            trabajador  (avisos, WhatsApp, tareas) ─┘
```

| Archivo | Para qué |
| --- | --- |
| `infra/docker/api.Dockerfile` | La API y el trabajador (la misma imagen; el trabajador usa `node dist/trabajador.js`). |
| `infra/docker/web.Dockerfile` | La web, en modo `standalone`. Las variables `NEXT_PUBLIC_*` se escriben al construir. |
| `infra/docker/respaldo.Dockerfile` | `pg_dump`, `age` y `rclone` con los scripts de respaldo y restauración. |
| `infra/compose.yml` | Producción: caddy, web, api, trabajador y postgres, con `healthcheck`. |
| `infra/compose.staging.yml` | Se pone encima del anterior: datos falsos, sin HTTPS propio. |
| `infra/Caddyfile` | Un dominio; `/v1/*` a la API, lo demás a la web; cabeceras de seguridad. |
| `infra/.env.example` | Lo que hay que llenar (nunca se sube el `.env` real). |
| `infra/scripts/provisionar-vps.sh` | Prepara el servidor: usuario sin root, SSH con llave, firewall, fail2ban, Docker, cron. |
| `infra/scripts/respaldo.sh` y `restaurar.sh` | Ver `docs/operacion/restauracion.md`. |

## Levantar (producción)

```bash
cp infra/.env.example infra/.env        # llenar según docs/operacion/secretos.md
docker compose -f infra/compose.yml --env-file infra/.env up -d --build
```

La API aplica las migraciones al arrancar; el trabajador espera a que la API esté sana. Para actualizar:
`git pull` y el mismo comando. Para ver qué pasa: `docker compose … logs -f api trabajador`.

## Staging

```bash
# En infra/.env: ORIGEN_PUBLICO=https://<dirección del túnel>   (y PUERTO_HTTP si el 8080 está ocupado)
docker compose -f infra/compose.yml -f infra/compose.staging.yml --env-file infra/.env up -d --build
```

Con datos falsos (`FIXER_ENTORNO=piloto`): el código de entrada aparece en pantalla para teléfonos `5555…`,
así que nadie recibe mensajes reales. En la etapa 0 se expone con un túnel gratis de Cloudflare
(`cloudflared tunnel --url http://localhost:8080`).

## Monitoreo

- `GET /v1/salud` responde 200 si la base contesta (lo usa el `healthcheck` de Docker).
- `GET /v1/salud/trabajador` responde **503** si el trabajador lleva más de 5 minutos sin correr. Es el que
  conviene vigilar desde fuera (UptimeRobot u otro, a decidir con Edgar): si el trabajador se cae, los avisos
  y Sofía dejan de funcionar sin que la web lo note.
- Los registros salen en JSON por la salida estándar y Docker los rota (10 MB × 5 archivos por contenedor).
- Errores con Sentry: **no está configurado**; se instala solo con la aprobación de Edgar.

## Escalera de costos

| Etapa | Dónde | Costo aproximado |
| --- | --- | --- |
| 0 | El computador de Edgar + túnel gratis de Cloudflare | US$0 |
| 1 | VPS de 2 GB (Vultr, Ciudad de México o Miami) | ~US$10 al mes |
| 2 | 4 GB + respaldos del proveedor | ~US$24–30 al mes |
| 3 | Base de datos administrada o aparte | según los datos |

Los precios se confirman en el checkout de cada proveedor. **No se compra ni se despliega nada sin el OK de
Edgar.**

## Qué se probó y qué no

Probado en una máquina local con Docker (2026-12-13): las tres imágenes se construyen; el compose de
staging levanta Caddy, web, API, trabajador y Postgres sanos; las páginas públicas, `robots.txt`, `llms.txt`,
`/v1/salud`, `/v1/tarifario` responden 200 a través de Caddy; la entrada al panel por código funciona con
cookie del mismo dominio; el webhook de WhatsApp responde 404 mientras no haya configuración de Meta.

**No probado** (necesita un servidor y cuentas reales): HTTPS automático de Caddy con un dominio real, el
script `provisionar-vps.sh` en un servidor limpio, R2 como almacén de archivos y de respaldos, y la
restauración desde R2.
