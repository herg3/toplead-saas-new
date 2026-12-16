#!/usr/bin/env bash
set -euo pipefail

PM2_APP_NAME="${PM2_APP_NAME:-toplede-backend}"
PRODUCTION_PORT="${PRODUCTION_PORT:-3000}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND_DIR="${ROOT_DIR}/apps/backend"
OWNER_DIR="${ROOT_DIR}/apps/web-owner"
PLATFORM_DIR="${ROOT_DIR}/apps/web-platform"
DEPLOY_STATE_DIR="${DEPLOY_STATE_DIR:-/var/www/toplede/deploy-state}"
PREVIOUS_FILE="${DEPLOY_STATE_DIR}/production.previous"
CURRENT_FILE="${DEPLOY_STATE_DIR}/production.current"
ROLLBACK_HISTORY_FILE="${DEPLOY_STATE_DIR}/production.rollback.log"

run_step() {
  echo
  echo "==> $*"
}

require_file() {
  if [ ! -f "$1" ]; then
    echo "Missing required file: $1" >&2
    exit 1
  fi
}

run_npm_ci() {
  local app_dir="$1"
  cd "${app_dir}"
  if [ -f package-lock.json ]; then
    npm ci
  else
    npm install
  fi
}

cd "${ROOT_DIR}"

require_file "${BACKEND_DIR}/.env"
require_file "${BACKEND_DIR}/package.json"
require_file "${OWNER_DIR}/package.json"
require_file "${PLATFORM_DIR}/package.json"
mkdir -p "${DEPLOY_STATE_DIR}"

if [ -n "${ROLLBACK_REF:-}" ]; then
  TARGET_REF="${ROLLBACK_REF}"
elif [ -f "${PREVIOUS_FILE}" ]; then
  TARGET_REF="$(cat "${PREVIOUS_FILE}")"
else
  echo "No rollback target found. Set ROLLBACK_REF=<tag-or-commit> or deploy once with deploy-production.sh." >&2
  exit 1
fi

CURRENT_BEFORE_ROLLBACK="$(git rev-parse HEAD)"
echo "Current commit before rollback: $(git rev-parse --short HEAD)"
echo "Rollback target: ${TARGET_REF}"

run_step "Fetch latest refs"
git fetch origin --tags
git checkout "${TARGET_REF}"

TARGET_COMMIT="$(git rev-parse --short HEAD)"
TARGET_COMMIT_FULL="$(git rev-parse HEAD)"
echo "Rollback commit: ${TARGET_COMMIT}"

run_step "Install backend dependencies"
run_npm_ci "${BACKEND_DIR}"

run_step "Generate Prisma client"
cd "${BACKEND_DIR}"
./node_modules/.bin/prisma generate

run_step "Build backend"
npm run build

run_step "Install owner frontend dependencies"
run_npm_ci "${OWNER_DIR}"

run_step "Build owner frontend"
cd "${OWNER_DIR}"
npm run build

run_step "Install platform frontend dependencies"
run_npm_ci "${PLATFORM_DIR}"

run_step "Build platform frontend"
cd "${PLATFORM_DIR}"
npm run build

run_step "Restart backend with PM2"
cd "${BACKEND_DIR}"
if pm2 describe "${PM2_APP_NAME}" >/dev/null 2>&1; then
  pm2 restart "${PM2_APP_NAME}" --update-env
else
  PORT="${PRODUCTION_PORT}" NODE_ENV=production pm2 start dist/main.js \
    --name "${PM2_APP_NAME}" \
    --cwd "${BACKEND_DIR}" \
    --update-env
fi
pm2 save

run_step "Validate and reload Nginx"
nginx -t
systemctl reload nginx

run_step "Health check"
sleep 2
curl -fsS "http://127.0.0.1:${PRODUCTION_PORT}/api/health" >/dev/null

printf '%s\n' "${TARGET_COMMIT_FULL}" > "${CURRENT_FILE}"
printf '%s from=%s to=%s rollback_ref=%s\n' "$(date -Is)" "${CURRENT_BEFORE_ROLLBACK}" "${TARGET_COMMIT_FULL}" "${TARGET_REF}" >> "${ROLLBACK_HISTORY_FILE}"

echo
echo "Rollback completed: ${TARGET_COMMIT}"
