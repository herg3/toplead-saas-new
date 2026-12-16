# Single-Node Server Deployment Plan

Last updated: 2026-06-02

## Chosen First-Launch Architecture

Current confirmed direction:

- one `4C8G` Linux server
- backend runs on the server with `PM2`
- MySQL runs in `Docker`
- MySQL data is persisted to host directories
- merchant admin and platform admin are built static sites served by `Nginx`
- public API is reverse-proxied by `Nginx`
- images and public media target Tencent Cloud `COS`

This is the first-launch cost-control architecture.

Current domain plan:

- `owner.topleap.cn`
- `platform.topleap.cn`
- `api.topleap.cn`
- reserve `static.topleap.cn` for later COS/CDN access

## Server Layout

Recommended directories:

```text
/var/www/toplede
  apps/
    backend/
    web-owner/dist/
    web-platform/dist/

/data/toplede
  mysql/
    data/
    conf/
    log/
  backups/
    mysql/

/var/log/toplede
  backend.out.log
  backend.err.log
```

## Process Layout

- `PM2`
  - backend only
- `Docker`
  - MySQL only
- `Nginx`
  - `owner.example.com`
  - `platform.example.com`
  - `api.example.com`

## Existing Repo Templates

- MySQL Docker compose template:
  - `ops/docker/docker-compose.mysql.template.yml`
- backend single-node production env template:
  - `ops/env/backend.production.single-node.env.template`
- backend `topleap.cn` example:
  - `ops/env/backend.production.topleap.cn.env.example`
- PM2 backend template:
  - `ops/pm2/ecosystem.production.template.cjs`
- PM2 deployment helper:
  - `ops/scripts/deploy-backend-pm2.template.sh`
- Nginx production template:
  - `ops/nginx/toplede.production.conf.template`
- Nginx single-node replaceable-domain template:
  - `ops/nginx/toplede.production.single-node.example.conf`
- Nginx `topleap.cn` example:
  - `ops/nginx/toplede.production.topleap.cn.example.conf`
- server bootstrap helper:
  - `ops/scripts/bootstrap-single-node.template.sh`
- server directory initialization helper:
  - `ops/scripts/initialize-server-layout.template.sh`
- MySQL backup script template:
  - `ops/scripts/backup-mysql-to-cos.template.sh`

## MySQL Persistence

MySQL must not run on the container writable layer.

Use host-mounted directories:

- `/data/toplede/mysql/data`
- `/data/toplede/mysql/conf`
- `/data/toplede/mysql/log`

The compose template already mounts these paths.

## MySQL Backup

Required baseline:

1. daily `mysqldump`
2. compressed backup saved to `/data/toplede/backups/mysql`
3. backup uploaded to COS
4. local retention cleanup
5. cloud disk snapshots

Reference script:

- `ops/scripts/backup-mysql-to-cos.template.sh`

Suggested cron:

```cron
0 3 * * * /usr/local/bin/backup-mysql-to-cos.sh >> /var/log/toplede/mysql-backup.log 2>&1
```

## Ports

Expose publicly:

- `80`
- `443`

Keep internal only:

- `3000` backend internal listener
- `3306` MySQL bound to `127.0.0.1`

## Current COS Boundary

Important: the current backend repository already has production env placeholders such as:

- `UPLOAD_STORAGE_DRIVER`
- `UPLOAD_OBJECT_BUCKET`
- `UPLOAD_OBJECT_REGION`
- `UPLOAD_OBJECT_ENDPOINT`
- `UPLOAD_OBJECT_CDN_ORIGIN`

But the current upload implementation is still local-file based signed access.
There is not yet a real Tencent COS storage adapter in `apps/backend/src/modules/upload/upload.service.ts`.

That means:

- this single-node deployment can go live with local uploads if explicitly acknowledged
- "images fully moved to COS" is not yet complete in code
- implementing the actual COS adapter is a separate delivery item

## Recommended First Online Sequence

1. run `ops/scripts/bootstrap-single-node.template.sh`
2. run `ops/scripts/initialize-server-layout.template.sh`
3. bring up MySQL Docker with host mounts
4. prepare backend production `.env`
5. run backend build and `prisma db push`
6. run `prisma:seed:prod`
7. deploy owner/platform static builds
8. configure Nginx and HTTPS
9. configure backup cron and disk snapshots
10. decide whether first launch uses local uploads or waits for COS adapter

## PM2 Commands

Common commands after the backend is deployed:

```bash
pm2 start /var/www/toplede/ops/pm2/ecosystem.production.template.cjs
pm2 status
pm2 logs toplede-backend
pm2 restart toplede-backend
pm2 save
```

The helper script `ops/scripts/deploy-backend-pm2.template.sh` wraps the common validation, build, and reload flow.

## Acceptance

This single-node deployment plan is ready when:

- backend is running under PM2
- MySQL is running in Docker with host-mounted persistence
- backup job has been tested once
- one disk snapshot policy is enabled
- owner/platform/api domains are reachable over HTTPS
