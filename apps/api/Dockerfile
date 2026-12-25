# Multi-stage Dockerfile for apps/api (Dokploy)
# Build context must be the monorepo root.

FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/health-engine/package.json ./packages/health-engine/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --filter @healthy/api... --frozen-lockfile=false

FROM deps AS builder
COPY packages/shared-types ./packages/shared-types
COPY packages/health-engine ./packages/health-engine
COPY apps/api ./apps/api
RUN pnpm --filter @healthy/shared-types build \
  && pnpm --filter @healthy/health-engine build \
  && pnpm --filter @healthy/api build \
  && pnpm --filter @healthy/api --prod deploy /prod/api

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 fastify

COPY --from=builder --chown=fastify:nodejs /prod/api/package.json ./
COPY --from=builder --chown=fastify:nodejs /prod/api/node_modules ./node_modules
COPY --from=builder --chown=fastify:nodejs /prod/api/dist ./dist
COPY --from=builder --chown=fastify:nodejs /app/apps/api/sql ./sql

USER fastify
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/health || exit 1

CMD ["node", "dist/server.js"]
