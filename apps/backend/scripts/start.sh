#!/usr/bin/env sh
# Production entrypoint: apply pending Prisma migrations, then start the server.
set -e

cd /app/apps/backend

echo "[start] applying migrations against $DATABASE_URL ..."
node /app/node_modules/prisma/build/index.js migrate deploy --schema=prisma/schema.prisma || {
  echo "[start] prisma migrate deploy failed" >&2
  exit 1
}

echo "[start] launching backend"
exec node /app/apps/backend/dist/index.js
