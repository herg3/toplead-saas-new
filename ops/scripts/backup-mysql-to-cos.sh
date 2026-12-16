#!/usr/bin/env bash
set -euo pipefail

PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:${PATH:-}"
export PATH

APP_ROOT="${APP_ROOT:-/var/www/toplede/apps/toplede}"
BACKEND_ENV_FILE="${BACKEND_ENV_FILE:-${APP_ROOT}/apps/backend/.env}"
BACKUP_DIR="${BACKUP_DIR:-/data/toplede/backups/mysql}"
COS_DESTINATION="${COS_DESTINATION:-cos://topleap-backup-1437298507/mysql-backups/}"
LOCAL_RETENTION_DAYS="${LOCAL_RETENTION_DAYS:-7}"
NODE_BIN="${NODE_BIN:-node}"
MYSQLDUMP_BIN="${MYSQLDUMP_BIN:-mysqldump}"
COSCLI_BIN="${COSCLI_BIN:-coscli}"
DRY_RUN="${DRY_RUN:-false}"

run_step() {
  echo
  echo "==> $*"
}

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    exit 1
  fi
}

require_file() {
  if [ ! -f "$1" ]; then
    echo "Missing required file: $1" >&2
    exit 1
  fi
}

if [[ ! "${COS_DESTINATION}" =~ /$ ]]; then
  COS_DESTINATION="${COS_DESTINATION}/"
fi

require_command "${NODE_BIN}"
require_command "${MYSQLDUMP_BIN}"
require_command gzip
require_command "${COSCLI_BIN}"
require_command grep
require_file "${BACKEND_ENV_FILE}"

umask 077
mkdir -p "${BACKUP_DIR}"

MYSQL_DEFAULTS_FILE="$(mktemp /tmp/topleap-mysql-backup.XXXXXX.cnf)"
MYSQLDUMP_STDERR_FILE="$(mktemp /tmp/topleap-mysqldump.XXXXXX.stderr)"
cleanup() {
  rm -f "${MYSQL_DEFAULTS_FILE}" "${MYSQLDUMP_STDERR_FILE}"
}
trap cleanup EXIT
export BACKEND_ENV_FILE MYSQL_DEFAULTS_FILE

DATABASE="$(${NODE_BIN} <<'NODE'
const fs = require('fs');
const envFile = process.env.BACKEND_ENV_FILE;
const defaultsFile = process.env.MYSQL_DEFAULTS_FILE;
const env = fs.readFileSync(envFile, 'utf8');
const line = env.split(/\r?\n/).find((item) => /^\s*(?:export\s+)?DATABASE_URL\s*=/.test(item));
if (!line) {
  console.error(`DATABASE_URL not found in ${envFile}`);
  process.exit(1);
}
let value = line.replace(/^\s*(?:export\s+)?DATABASE_URL\s*=\s*/, '').trim();
if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
  value = value.slice(1, -1);
}
const url = new URL(value);
if (url.protocol !== 'mysql:') {
  console.error(`Unsupported DATABASE_URL protocol: ${url.protocol}`);
  process.exit(1);
}
const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
if (!database) {
  console.error('DATABASE_URL does not include a database name');
  process.exit(1);
}
const lines = [
  '[client]',
  `host=${url.hostname || '127.0.0.1'}`,
  `port=${url.port || '3306'}`,
  `user=${decodeURIComponent(url.username)}`,
  `password=${decodeURIComponent(url.password)}`,
  'default-character-set=utf8mb4',
  '',
];
fs.writeFileSync(defaultsFile, lines.join('\n'), { mode: 0o600 });
console.log(database);
NODE
)"

TIMESTAMP="$(date +%F_%H%M%S)"
FILENAME="${DATABASE}_${TIMESTAMP}.sql.gz"
FILEPATH="${BACKUP_DIR}/${FILENAME}"
REMOTE_PATH="${COS_DESTINATION}${FILENAME}"

run_step "Prepare MySQL backup"
echo "Database: ${DATABASE}"
echo "Backup file: ${FILEPATH}"
echo "COS destination: ${REMOTE_PATH}"

if [ "${DRY_RUN}" = "true" ]; then
  echo "DRY_RUN=true, skip mysqldump and COS upload."
  exit 0
fi

run_step "Dump and compress MySQL database"
if ! "${MYSQLDUMP_BIN}" \
  --defaults-extra-file="${MYSQL_DEFAULTS_FILE}" \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  --events \
  --no-tablespaces \
  --default-character-set=utf8mb4 \
  --set-gtid-purged=OFF \
  "${DATABASE}" 2>"${MYSQLDUMP_STDERR_FILE}" | gzip -9 > "${FILEPATH}"; then
  cat "${MYSQLDUMP_STDERR_FILE}" >&2
  rm -f "${FILEPATH}"
  exit 1
fi

if grep -E '(^|[[:space:]])Error:' "${MYSQLDUMP_STDERR_FILE}" >/dev/null; then
  cat "${MYSQLDUMP_STDERR_FILE}" >&2
  rm -f "${FILEPATH}"
  exit 1
fi

if [ -s "${MYSQLDUMP_STDERR_FILE}" ]; then
  cat "${MYSQLDUMP_STDERR_FILE}" >&2
fi

test -s "${FILEPATH}"

run_step "Upload backup to COS"
"${COSCLI_BIN}" cp "${FILEPATH}" "${REMOTE_PATH}"

run_step "Verify COS object exists"
"${COSCLI_BIN}" ls "${COS_DESTINATION}" | grep -F "${FILENAME}" >/dev/null

run_step "Clean local old backups"
find "${BACKUP_DIR}" -type f -name "${DATABASE}_*.sql.gz" -mtime +"${LOCAL_RETENTION_DAYS}" -delete

echo
echo "MySQL backup completed: ${FILEPATH}"
echo "COS object: ${REMOTE_PATH}"