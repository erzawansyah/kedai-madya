#!/bin/sh
# Container start: apply migrations, load the seed (idempotent), then hand over to the server.
set -eu

mkdir -p "${UPLOAD_DIR:-/app/data/uploads}"

echo "[madya] applying database migrations"
node /app/dist-scripts/migrate.mjs

# The seed only inserts rows that do not exist yet, so running it on every start is safe.
# It also creates the first owner from ADMIN_USERNAME / ADMIN_PASSWORD when no user exists.
if [ "${SKIP_SEED:-0}" != "1" ]; then
  echo "[madya] loading seed content"
  node /app/dist-scripts/seed.mjs
fi

# Migrations already ran above; tell instrumentation.ts not to repeat them.
export SKIP_MIGRATE=1

echo "[madya] starting: $*"
exec "$@"
