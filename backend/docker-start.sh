#!/bin/sh
set -e

echo "Applying Prisma migrations..."
npx prisma migrate deploy

if [ "${SEED_DATABASE:-false}" = "true" ]; then
  if [ "${NODE_ENV:-development}" = "production" ] && [ "${ALLOW_PRODUCTION_SEED:-false}" != "true" ]; then
    echo "Skipping database seed in production. Set ALLOW_PRODUCTION_SEED=true to seed intentionally."
  else
    echo "Seeding database..."
    npx prisma db seed
  fi
fi

exec node dist/server.js
