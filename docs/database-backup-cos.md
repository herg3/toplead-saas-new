# MySQL Backup To Tencent COS

This document records the current low-cost production database backup flow.

## Scope

```text
Production database: toplede_prod
Database source:     apps/backend/.env DATABASE_URL
Local backup path:   /data/toplede/backups/mysql
COS bucket:          topleap-backup-1437298507
COS region:          ap-guangzhou
COS prefix:          mysql-backups/
Local retention:     7 days
```

The backup script does not store the MySQL password itself. It reads `DATABASE_URL` from the production backend `.env` file and writes a temporary MySQL defaults file with `0600` permissions during the backup. The temporary file is removed when the script exits.

The script uses `--no-tablespaces` for MySQL 8 so the application database user does not need the global `PROCESS` privilege just to run backups.

## One-Time Server Setup

COSCLI must already be installed and configured with the CAM sub-user key that only has access to the backup bucket.

Verify COS access:

```bash
coscli ls cos://topleap-backup-1437298507/
```

Install the backup script from the Git working tree:

```bash
cd /var/www/toplede/apps/toplede
git pull --ff-only origin main

mkdir -p /data/toplede/backups/mysql /var/log/toplede
cp ops/scripts/backup-mysql-to-cos.sh /usr/local/bin/topleap-backup-mysql-to-cos
chmod 755 /usr/local/bin/topleap-backup-mysql-to-cos
```

Check script syntax on the server:

```bash
bash -n /usr/local/bin/topleap-backup-mysql-to-cos
```

Run a dry run first. This checks configuration parsing and required commands without dumping or uploading data:

```bash
DRY_RUN=true /usr/local/bin/topleap-backup-mysql-to-cos
```

Run one real backup manually:

```bash
/usr/local/bin/topleap-backup-mysql-to-cos
```

Verify the backup exists locally and in COS:

```bash
ls -lh /data/toplede/backups/mysql
coscli ls cos://topleap-backup-1437298507/mysql-backups/
```

## Cron

Open crontab:

```bash
crontab -e
```

Add this line to run every day at 03:10 China time:

```cron
10 3 * * * /usr/local/bin/topleap-backup-mysql-to-cos >> /var/log/toplede/mysql-backup.log 2>&1
```

Check the configured cron entry:

```bash
crontab -l | grep topleap-backup-mysql-to-cos
```

Check logs after the scheduled run:

```bash
tail -n 100 /var/log/toplede/mysql-backup.log
```

## Manual Restore Drill To Staging

Never restore a backup into production unless there is a separate incident plan. Use staging for restore drills.

Download one backup from COS:

```bash
coscli cp cos://topleap-backup-1437298507/mysql-backups/<backup-file>.sql.gz /tmp/<backup-file>.sql.gz
```

Restore to staging database:

```bash
gunzip -c /tmp/<backup-file>.sql.gz | mysql -u toplede -p toplede_staging
```

Then restart staging backend and check it:

```bash
pm2 restart toplede-backend-staging --update-env
curl -i http://127.0.0.1:3001/api/health
```

## COS Lifecycle Rule

Create a COS lifecycle rule for the backup bucket:

```text
Scope:  prefix mysql-backups/
Action: delete current objects after 90 days
```

Keep local backups short, usually 7 days, and rely on COS for longer retention.

## Important Limits

```text
1. Code rollback does not roll back database data.
2. Database backups must be tested by restoring to staging.
3. Do not put SecretId, SecretKey, or DATABASE_URL into Git.
4. Keep backup bucket private. Do not add CDN or public domain access.
5. For releases with schema changes, create a manual backup immediately before deployment.
```

Manual pre-release backup command:

```bash
/usr/local/bin/topleap-backup-mysql-to-cos
```