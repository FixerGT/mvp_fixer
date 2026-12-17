# Dónde desplegar Fixer

Fixer son tres procesos (web, API y trabajador de avisos) más una base Postgres y un almacén de archivos. Eso decide dónde cabe.

## Opciones

| | VPS propio (Docker Compose) | Plataforma administrada con Docker (Render, Railway, Fly) | Vercel + API aparte + Postgres administrado |
| --- | --- | --- | --- |
| Costo al mes | US$6–12 | US$25–50 (web, API, trabajador y Postgres) | US$20+ por pieza, variable |
| Quién parcha y vigila | **Tú**: sistema operativo, SSH, firewall, Docker | La plataforma | La plataforma |
| Si cae el servidor | Todo cae hasta que lo levantes | Se reinicia sola; la base no depende de la máquina | Igual |
| Respaldos de la base | Script propio (listo y probado en local, no con R2) | Diarios y con restauración a un punto en el tiempo | Igual |
| Despliegue y vuelta atrás | Manual | Un clic, con historial | Un clic |
| Seguridad de la máquina | Tu responsabilidad | De la plataforma | De la plataforma |
| Trabajador y tareas programadas | Caben | Caben (servicio de fondo) | **No caben bien** en funciones sin estado |
| Ajuste al código de hoy | Ninguno (ya está) | Mismas imágenes Docker; hay que enrutar `/v1/*` a la API | Partir en tres proveedores |

## Riesgos reales del VPS
- Un solo punto de falla: si el disco o la máquina fallan, se cae todo.
- Tú eres el equipo de operaciones: parches, claves SSH, firewall, certificados, disco lleno.
- Los respaldos solo sirven si se restauran de verdad. Hoy se probaron en local, no desde R2.
- Un ataque o un pico de visitas golpea directo al servidor.

## Recomendación
Para salir al público con un equipo pequeño y sin una persona de operaciones: **plataforma administrada con las mismas imágenes Docker**, con Cloudflare gratis delante (DNS, protección contra ataques, caché de lo público). La base administrada con respaldos diarios es lo que más riesgo quita.

El VPS sigue siendo válido si el costo pesa más que el riesgo, o si alguien se encarga de operarlo. Para eso quedan listos `infra/compose.yml`, `infra/Caddyfile` y `infra/scripts/provisionar-vps.sh`.

## Qué hay que hacer para la plataforma administrada
1. La web y la API deben vivir bajo un mismo dominio (las cookies de sesión son `__Host-`, sin dominios cruzados). Caddy lo hace hoy; en la plataforma, que la web reenvíe `/v1/*` a la API (`rewrites` en `next.config.ts`).
2. Tres servicios: web, API y trabajador (mismo código de la API, otro comando: `dist/trabajador.js`). Variables como en `infra/.env.example`.
3. Postgres administrado con respaldos diarios, y `DATABASE_URL` en la API y el trabajador.
4. Archivos en Cloudflare R2 (`FIXER_ARCHIVOS=s3`).
5. Con `FIXER_CONFIAR_PROXY=1`, comprobar cuántos proxies hay delante para que el límite por IP lea la IP correcta (ver `ipDe` en `apps/api/src/app.ts`).

Nada se despliega ni se contrata sin tu aprobación.
