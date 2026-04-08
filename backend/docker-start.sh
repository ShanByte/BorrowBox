#!/bin/sh
set -e

echo "Applying Prisma migrations..."
npx prisma migrate deploy

is_production_deploy="false"
if [ "${NODE_ENV:-}" = "production" ] || [ -n "${RENDER_EXTERNAL_URL:-}" ]; then
  is_production_deploy="true"
fi

if [ "${SEED_DATABASE:-false}" = "true" ]; then
  if [ "$is_production_deploy" = "true" ] && [ "${ALLOW_PRODUCTION_SEED:-false}" != "true" ]; then
    echo "Skipping database seed in production. Set ALLOW_PRODUCTION_SEED=true to seed intentionally."
  else
    echo "Seeding database..."
    npx prisma db seed
  fi
fi

exec node dist/server.js
