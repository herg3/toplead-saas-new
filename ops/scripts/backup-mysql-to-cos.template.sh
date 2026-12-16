#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/data/toplede/backups/mysql"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_DATABASE="${MYSQL_DATABASE:-toplede_prod}"
MYSQL_USER="${MYSQL_USER:-toplede_user}"
MYSQL_PASSWORD="${MYSQL_PASSWORD:-change_me}"
COS_DESTINATION="${COS_DESTINATION:-cos://your-bucket/mysql-backups/}"

TIMESTAMP="$(date +%F_%H%M%S)"
FILENAME="${MYSQL_DATABASE}_${TIMESTAMP}.sql.gz"
FILEPATH="${BACKUP_DIR}/${FILENAME}"

mkdir -p "${BACKUP_DIR}"

mysqldump \
  -h "${MYSQL_HOST}" \
  -P "${MYSQL_PORT}" \
  -u "${MYSQL_USER}" \
  -p"${MYSQL_PASSWORD}" \
  --single-transaction \
  --routines \
  --triggers \
  --events \
  --default-character-set=utf8mb4 \
  "${MYSQL_DATABASE}" | gzip > "${FILEPATH}"

if command -v coscmd >/dev/null 2>&1; then
  coscmd upload "${FILEPATH}" "${COS_DESTINATION}"
elif command -v coscli >/dev/null 2>&1; then
  coscli cp "${FILEPATH}" "${COS_DESTINATION}"
else
  echo "Neither coscmd nor coscli is installed." >&2
  exit 1
fi

find "${BACKUP_DIR}" -type f -name '*.sql.gz' -mtime +"${RETENTION_DAYS}" -delete

echo "Backup completed: ${FILEPATH}"
