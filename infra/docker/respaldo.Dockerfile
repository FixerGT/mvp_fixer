# syntax=docker/dockerfile:1
# Herramientas del respaldo: pg_dump/pg_restore (Postgres 16), age (cifrado) y rclone (copia a R2).
# Los scripts van dentro para que el servidor solo necesite Docker.
FROM alpine:3.21
RUN apk add --no-cache bash curl postgresql16-client age rclone tzdata
COPY infra/scripts/respaldo.sh /usr/local/bin/respaldo
COPY infra/scripts/restaurar.sh /usr/local/bin/restaurar
RUN chmod +x /usr/local/bin/respaldo /usr/local/bin/restaurar
ENV TZ=America/Guatemala
ENTRYPOINT ["/bin/bash"]
