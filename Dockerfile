# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM base AS prisma-cli
WORKDIR /prisma-cli
# Install prisma and all of its transitive runtime dependencies (effect,
# @prisma/config, @prisma/engines, etc.) in an isolated directory so
# `prisma migrate deploy` works cleanly at container startup without
# pulling devDependencies into the Next.js standalone runtime.
RUN npm install --no-save --no-audit --no-fund prisma@6.19.3

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
ENV DATABASE_URL="postgresql://budgie:budgie@localhost:5432/budgie?schema=public"
ENV SESSION_SECRET="docker-build-placeholder-secret"
RUN npm run build

# Minimal production runner using Next.js standalone output, isolated Prisma CLI
# for startup migrations, and scripts/self-update.js for one-click Docker updates.
# Runs as root so an optionally mounted /var/run/docker.sock works out of the
# box across Linux, Unraid, Synology, and Docker Desktop hosts.
FROM base AS runner
ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts/self-update.js ./scripts/self-update.js
COPY --from=prisma-cli /prisma-cli/node_modules /prisma-cli/node_modules

# Verify at build time that the Prisma CLI and all transitive modules resolve cleanly.
RUN node /prisma-cli/node_modules/prisma/build/index.js migrate deploy --schema=/app/prisma/schema.prisma --help >/dev/null

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

CMD ["sh", "-c", "node /prisma-cli/node_modules/prisma/build/index.js migrate deploy --schema=/app/prisma/schema.prisma && node server.js"]
