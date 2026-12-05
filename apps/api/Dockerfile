# Build from repository root:
#   API runtime:  docker build -f apps/api/Dockerfile -t career-switch-assistant-api .
#   DB migrator:  docker build -f apps/api/Dockerfile --target migrator -t career-switch-assistant-migrator .

FROM node:20-alpine AS builder
WORKDIR /app

# Install workspace dependencies needed to generate Prisma client and build NestJS
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci --ignore-scripts --workspace=@career-switch-assistant/api --include-workspace-root

# Copy API source and Prisma schema, generate client, and compile TypeScript
COPY apps/api ./apps/api
RUN npx prisma generate --schema=apps/api/prisma/schema.prisma \
  && npm run build --workspace=@career-switch-assistant/api

# Migration image (includes hoisted Prisma CLI for one-off ECS RunTask migrations)
FROM node:20-alpine AS migrator
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

USER node

CMD ["node_modules/.bin/prisma", "migrate", "deploy", "--schema=apps/api/prisma/schema.prisma"]

# Install production-only dependencies in a clean stage
FROM node:20-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci --omit=dev --ignore-scripts --workspace=@career-switch-assistant/api --include-workspace-root

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001

COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

USER node
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/api/dist/main.js"]
