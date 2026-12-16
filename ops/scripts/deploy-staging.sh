#!/usr/bin/env bash
set -euo pipefail

DEPLOY_REF="${DEPLOY_REF:-staging}"
PM2_APP_NAME="${PM2_APP_NAME:-toplede-backend-staging}"
STAGING_PORT="${STAGING_PORT:-3001}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND_DIR="${ROOT_DIR}/apps/backend"
OWNER_DIR="${ROOT_DIR}/apps/web-owner"
PLATFORM_DIR="${ROOT_DIR}/apps/web-platform"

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

run_step "Fetch latest staging code"
git fetch origin --tags
if git show-ref --verify --quiet "refs/remotes/origin/${DEPLOY_REF}"; then
  git checkout "${DEPLOY_REF}"
  git pull --ff-only origin "${DEPLOY_REF}"
else
  git checkout "${DEPLOY_REF}"
fi

CURRENT_COMMIT="$(git rev-parse --short HEAD)"
echo "Deploying staging ref: ${DEPLOY_REF}"
echo "Deploying staging commit: ${CURRENT_COMMIT}"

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

run_step "Restart staging backend with PM2"
cd "${BACKEND_DIR}"
if pm2 describe "${PM2_APP_NAME}" >/dev/null 2>&1; then
  pm2 restart "${PM2_APP_NAME}" --update-env
else
  PORT="${STAGING_PORT}" NODE_ENV=staging pm2 start dist/main.js \
    --name "${PM2_APP_NAME}" \
    --cwd "${BACKEND_DIR}" \
    --update-env
fi
pm2 save

run_step "Validate and reload Nginx"
nginx -t
systemctl reload nginx

run_step "Staging health check"
sleep 2
curl -fsS "http://127.0.0.1:${STAGING_PORT}/api/health" >/dev/null

echo
echo "Staging deploy completed: ${CURRENT_COMMIT}"
