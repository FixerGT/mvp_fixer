# syntax=docker/dockerfile:1
# Imagen de la web (Next.js en modo standalone). Se construye desde la raíz del repositorio:
#   docker build -f infra/docker/web.Dockerfile \
#     --build-arg NEXT_PUBLIC_SITIO_URL=https://fixer.gt -t fixer-web .
# Las variables NEXT_PUBLIC_* se escriben en el empaquetado al construir: cambiarlas exige reconstruir.

FROM node:22-alpine AS construir
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages ./packages
COPY apps/web/package.json ./apps/web/package.json
RUN pnpm install --frozen-lockfile --filter web...
COPY apps/web ./apps/web

ARG NEXT_PUBLIC_SITIO_URL
# 1 solo en staging: muestra el código de prueba en pantalla. En producción siempre 0.
ARG NEXT_PUBLIC_FIXER_MOCK=0
# Vacío = la API responde en el mismo dominio (Caddy manda /v1/* a la API): sin CORS ni cookies de otro sitio.
ARG NEXT_PUBLIC_FIXER_API_URL=
ARG NEXT_PUBLIC_MAPA_ESTILO_URL=
ARG NEXT_PUBLIC_RUTAS_URL=
ENV NEXT_PUBLIC_SITIO_URL=$NEXT_PUBLIC_SITIO_URL \
    NEXT_PUBLIC_FIXER_API_URL=$NEXT_PUBLIC_FIXER_API_URL \
    NEXT_PUBLIC_MAPA_ESTILO_URL=$NEXT_PUBLIC_MAPA_ESTILO_URL \
    NEXT_PUBLIC_RUTAS_URL=$NEXT_PUBLIC_RUTAS_URL \
    NEXT_PUBLIC_FIXER_DATOS=http \
    NEXT_PUBLIC_FIXER_MOCK=$NEXT_PUBLIC_FIXER_MOCK \
    FIXER_STANDALONE=1 \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter web build

FROM node:22-alpine
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=construir /repo/apps/web/.next/standalone ./
COPY --from=construir /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=construir /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
