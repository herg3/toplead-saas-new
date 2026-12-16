#!/usr/bin/env bash
set -euo pipefail

mkdir -p /var/www/toplede/apps/backend
mkdir -p /var/www/toplede/apps/web-owner/dist
mkdir -p /var/www/toplede/apps/web-platform/dist
mkdir -p /var/www/toplede/ops

mkdir -p /data/toplede/mysql/data
mkdir -p /data/toplede/mysql/conf
mkdir -p /data/toplede/mysql/log
mkdir -p /data/toplede/backups/mysql

mkdir -p /var/log/toplede

touch /var/log/toplede/backend.out.log
touch /var/log/toplede/backend.err.log
touch /var/log/toplede/mysql-backup.log

echo "Server directory layout initialized."
