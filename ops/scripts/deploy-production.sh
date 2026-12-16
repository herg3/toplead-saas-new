#!/usr/bin/env bash
set -euo pipefail

DEPLOY_REF="${DEPLOY_REF:-${DEPLOY_BRANCH:-main}}"
PM2_APP_NAME="${PM2_APP_NAME:-toplede-backend}"
PRODUCTION_PORT="${PRODUCTION_PORT:-3000}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND_DIR="${ROOT_DIR}/apps/backend"
OWNER_DIR="${ROOT_DIR}/apps/web-owner"
PLATFORM_DIR="${ROOT_DIR}/apps/web-platform"
DEPLOY_STATE_DIR="${DEPLOY_STATE_DIR:-/var/www/toplede/deploy-state}"
PREVIOUS_FILE="${DEPLOY_STATE_DIR}/production.previous"
CURRENT_FILE="${DEPLOY_STATE_DIR}/production.current"
HISTORY_FILE="${DEPLOY_STATE_DIR}/production.history.log"
ROLLBACK_SCRIPT="${ROOT_DIR}/ops/scripts/rollback-production.sh"
AUTO_ROLLBACK="${AUTO_ROLLBACK:-true}"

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

handle_deploy_error() {
  local exit_code="$1"
  local line_no="$2"

  trap - ERR
  echo
  echo "Deploy failed at line ${line_no} with exit code ${exit_code}." >&2

  if [ "${AUTO_ROLLBACK}" != "true" ]; then
    echo "AUTO_ROLLBACK is disabled. Leaving current worktree unchanged." >&2
    exit "${exit_code}"
  fi

  if [ -z "${BEFORE_COMMIT_FULL:-}" ]; then
    echo "No previous commit was recorded. Automatic rollback cannot run." >&2
    exit "${exit_code}"
  fi

  local current_commit
  current_commit="$(git rev-parse HEAD 2>/dev/null || true)"
  if [ "${current_commit}" = "${BEFORE_COMMIT_FULL}" ]; then
    echo "Worktree is already at the pre-deploy commit. No rollback needed." >&2
    exit "${exit_code}"
  fi

  echo "Attempting automatic rollback to ${BEFORE_COMMIT_FULL}..." >&2
  if ROLLBACK_REF="${BEFORE_COMMIT_FULL}" \
    PM2_APP_NAME="${PM2_APP_NAME}" \
    PRODUCTION_PORT="${PRODUCTION_PORT}" \
    DEPLOY_STATE_DIR="${DEPLOY_STATE_DIR}" \
    bash "${ROLLBACK_SCRIPT}"; then
    printf '%s failed_deploy_ref=%s failed_commit=%s rolled_back_to=%s\n' "$(date -Is)" "${DEPLOY_REF}" "${current_commit}" "${BEFORE_COMMIT_FULL}" >> "${HISTORY_FILE}"
    echo "Automatic rollback completed." >&2
  else
    printf '%s failed_deploy_ref=%s failed_commit=%s rollback_to=%s rollback_failed=true\n' "$(date -Is)" "${DEPLOY_REF}" "${current_commit}" "${BEFORE_COMMIT_FULL}" >> "${HISTORY_FILE}"
    echo "Automatic rollback failed. Manual intervention is required." >&2
  fi

  exit "${exit_code}"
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
require_file "${ROLLBACK_SCRIPT}"
mkdir -p "${DEPLOY_STATE_DIR}"

BEFORE_COMMIT="$(git rev-parse --short HEAD)"
BEFORE_COMMIT_FULL="$(git rev-parse HEAD)"
echo "Current production commit before deploy: ${BEFORE_COMMIT}"
printf '%s\n' "${BEFORE_COMMIT_FULL}" > "${PREVIOUS_FILE}"
trap 'handle_deploy_error "$?" "${LINENO}"' ERR

run_step "Fetch latest code"
git fetch origin --tags
if git show-ref --verify --quiet "refs/remotes/origin/${DEPLOY_REF}"; then
  git checkout "${DEPLOY_REF}"
  git pull --ff-only origin "${DEPLOY_REF}"
else
  git checkout "${DEPLOY_REF}"
fi

CURRENT_COMMIT="$(git rev-parse --short HEAD)"
CURRENT_COMMIT_FULL="$(git rev-parse HEAD)"
echo "Deploying ref: ${DEPLOY_REF}"
echo "Deploying commit: ${CURRENT_COMMIT}"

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

trap - ERR
printf '%s\n' "${CURRENT_COMMIT_FULL}" > "${CURRENT_FILE}"
printf '%s previous=%s current=%s ref=%s\n' "$(date -Is)" "${BEFORE_COMMIT_FULL}" "${CURRENT_COMMIT_FULL}" "${DEPLOY_REF}" >> "${HISTORY_FILE}"

echo
echo "Deploy completed: ${CURRENT_COMMIT}"
echo "Previous commit recorded in: ${PREVIOUS_FILE}"
echo "Current commit recorded in: ${CURRENT_FILE}"
