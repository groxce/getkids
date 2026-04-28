# Multi-stage Dockerfile for the GetKids backend.
# Builds the monorepo workspace, then ships only the compiled backend
# + production node_modules + the Prisma schema/migrations.

FROM node:20-bookworm-slim AS base
ENV PNPM_HOME=/usr/local/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@9.15.1 --activate
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---- deps stage: install all deps (including dev) for the build ----
FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/parent/package.json apps/parent/package.json
COPY apps/child/package.json apps/child/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

# ---- build stage ----
FROM deps AS build
COPY . .
# Default to postgres for production; the schema honors DATABASE_URL.
RUN pnpm --filter @getkids/shared build
RUN pnpm --filter @getkids/backend exec prisma generate
RUN pnpm --filter @getkids/backend build

# ---- production stage ----
FROM base AS prod
ENV NODE_ENV=production
ENV PORT=4000
WORKDIR /app

# Copy production-only deps tree
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile --prod --filter @getkids/backend...

COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/backend/dist apps/backend/dist
COPY --from=build /app/apps/backend/prisma apps/backend/prisma
COPY apps/backend/scripts/start.sh apps/backend/scripts/start.sh
RUN chmod +x apps/backend/scripts/start.sh

EXPOSE 4000
CMD ["apps/backend/scripts/start.sh"]
