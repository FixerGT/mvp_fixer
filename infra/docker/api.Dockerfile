# syntax=docker/dockerfile:1
# Imagen de la API y del trabajador: la misma, con distinto comando.
#   API:         node dist/servidor.js   (por defecto)
#   Trabajador:  node dist/trabajador.js
# Se construye desde la raíz del repositorio:
#   docker build -f infra/docker/api.Dockerfile -t fixer-api .

FROM node:22-alpine AS construir
RUN corepack enable
WORKDIR /repo
# Primero solo lo que decide las dependencias: así la capa se reutiliza mientras no cambien.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages ./packages
COPY apps/api/package.json ./apps/api/package.json
RUN pnpm install --frozen-lockfile --filter @fixer/api...
COPY apps/api ./apps/api
RUN pnpm --filter @fixer/api build
# Solo las dependencias de producción (los paquetes @fixer/* ya van dentro del empaquetado).
RUN pnpm --filter @fixer/api deploy --legacy --prod /salida

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=construir /salida/node_modules ./node_modules
COPY --from=construir /repo/apps/api/dist ./dist
# Las migraciones se leen de ../drizzle respecto a dist/.
COPY --from=construir /repo/apps/api/drizzle ./drizzle
# Sin root dentro del contenedor.
USER node
EXPOSE 3510
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.FIXER_API_PUERTO||3510)+'/v1/salud').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/servidor.js"]
