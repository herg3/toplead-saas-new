# Staging Environment Runbook

This runbook creates a low-cost staging environment on the same CVM as production while isolating code, process, port, database, and upload files.

## Layout

Production stays unchanged:

```text
/var/www/toplede/apps/toplede
```

Staging uses:

```text
/var/www/toplede/apps/toplede-staging
```

Runtime separation:

```text
production backend: 127.0.0.1:3000, PM2 toplede-backend, database toplede_prod
staging backend:    127.0.0.1:3001, PM2 toplede-backend-staging, database toplede_staging
```

Staging domains:

```text
staging-owner.topleap.cn
staging-platform.topleap.cn
staging-api.topleap.cn
```

## DNS

Add three A records pointing to the CVM public IP:

```text
staging-owner     A     114.132.88.55
staging-platform  A     114.132.88.55
staging-api       A     114.132.88.55
```

## Database

Create a separate database. Reuse the existing application MySQL user only if that user is already restricted to local access.

```bash
mysql -u root -p
```

Then in MySQL:

```sql
CREATE DATABASE IF NOT EXISTS toplede_staging CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON toplede_staging.* TO 'toplede'@'127.0.0.1';
GRANT ALL PRIVILEGES ON toplede_staging.* TO 'toplede'@'localhost';
FLUSH PRIVILEGES;
```

If the production database user is not `toplede`, check `apps/backend/.env` and replace the user in the GRANT statements.

## Create The Staging Worktree

Run from the production Git working tree:

```bash
cd /var/www/toplede/apps/toplede
git fetch origin --tags
git worktree add /var/www/toplede/apps/toplede-staging -b staging origin/main
```

Push the staging branch once:

```bash
cd /var/www/toplede/apps/toplede-staging
git push -u origin staging
```

## Staging Backend Environment

Copy the template and edit values:

```bash
cd /var/www/toplede/apps/toplede-staging
cp ops/env/backend.staging.example apps/backend/.env
vi apps/backend/.env
```

Required values:

```text
PORT=3001
DATABASE_URL="mysql://toplede:<same-password-as-prod-user>@127.0.0.1:3306/toplede_staging"
CORS_ORIGIN=https://staging-owner.topleap.cn,https://staging-platform.topleap.cn
UPLOAD_DIR=/var/www/toplede-staging/uploads
```

Generate new staging-only JWT secrets:

```bash
openssl rand -base64 48
openssl rand -base64 48
```

Use the two generated values for:

```text
JWT_SECRET
JWT_REFRESH_SECRET
```

## Initialize Staging Schema

Use Prisma db push for the first low-cost staging setup:

```bash
cd /var/www/toplede/apps/toplede-staging/apps/backend
npm ci
./node_modules/.bin/prisma generate
./node_modules/.bin/prisma db push
```

Do not point staging to `toplede_prod`.

## Nginx

Copy the template and update certificate paths if needed:

```bash
cp /var/www/toplede/apps/toplede-staging/ops/nginx/toplede.staging.topleap.cn.example.conf /etc/nginx/conf.d/toplede-staging.conf
vi /etc/nginx/conf.d/toplede-staging.conf
```

The template expects:

```text
/etc/nginx/ssl/staging/fullchain.pem
/etc/nginx/ssl/staging/privkey.pem
```

Use Tencent Cloud SSL certificates for the three staging domains, or temporarily reuse an existing wildcard certificate if it covers `*.topleap.cn`.

Validate Nginx:

```bash
nginx -t
systemctl reload nginx
```

## Deploy Staging

```bash
cd /var/www/toplede/apps/toplede-staging
bash ops/scripts/deploy-staging.sh
```

Deploy a feature branch to staging:

```bash
cd /var/www/toplede/apps/toplede-staging
DEPLOY_REF=feature/some-feature bash ops/scripts/deploy-staging.sh
```

## Check Staging

```bash
pm2 list
curl -i http://127.0.0.1:3001/api/health
curl -I http://staging-owner.topleap.cn
curl -I http://staging-platform.topleap.cn
curl -i http://staging-api.topleap.cn/api/health
```

## Promotion To Production

After staging passes:

```bash
cd /var/www/toplede/apps/toplede
git checkout main
git pull --ff-only origin main
bash ops/scripts/deploy-production.sh
```

Do not deploy production from `/var/www/toplede/apps/toplede-staging`.
