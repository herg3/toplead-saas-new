#!/usr/bin/env bash
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/toplede/apps/toplede/apps/backend}"
PM2_APP_NAME="${PM2_APP_NAME:-toplede-backend}"
PORT="${PORT:-3000}"
NODE_ENV="${NODE_ENV:-production}"

cd "${APP_ROOT}"

if [ ! -f .env ]; then
  echo "Missing ${APP_ROOT}/.env" >&2
  exit 1
fi

npm ci
./node_modules/.bin/prisma validate
./node_modules/.bin/prisma generate
npm run build

if pm2 describe "${PM2_APP_NAME}" >/dev/null 2>&1; then
  pm2 restart "${PM2_APP_NAME}" --update-env
else
  PORT="${PORT}" NODE_ENV="${NODE_ENV}" pm2 start dist/main.js \
    --name "${PM2_APP_NAME}" \
    --cwd "${APP_ROOT}" \
    --update-env
fi
pm2 save

echo "Backend deployed and PM2 reloaded."
echo "Useful commands:"
echo "  pm2 status"
echo "  pm2 logs ${PM2_APP_NAME}"
echo "  pm2 restart ${PM2_APP_NAME}"
