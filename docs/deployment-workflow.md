# Production Deployment Workflow

This document records the low-cost deployment workflow for the current single-server production setup.

For the full Chinese release checklist, see [docs/release-flow.md](release-flow.md).

## Repository

Production source repository:

```text
https://github.com/herg3/topleap-saas.git
```

The initial production baseline tag is:

```text
prod-2026-07-30-baseline
```

## Current Server Path

The live Nginx and PM2 configuration already point to this directory:

```text
/var/www/toplede/apps/toplede
```

Use this existing directory as the Git working tree. Do not clone into a separate `releases` directory unless Nginx and PM2 are changed to point there.

## First-Time Server Setup

The GitHub repository is private. Configure server access with a read-only GitHub Deploy Key.

On the server:

```bash
ssh-keygen -t ed25519 -C "topleap-prod-deploy" -f /root/.ssh/topleap_prod_deploy -N ""
cat /root/.ssh/topleap_prod_deploy.pub
```

Add the printed public key in GitHub:

```text
Repository -> Settings -> Deploy keys -> Add deploy key
```

Use this title:

```text
topleap-prod-server
```

Leave `Allow write access` unchecked.

Then create the SSH config on the server:

```bash
cat > /root/.ssh/config <<'EOF'
Host github.com
  HostName github.com
  User git
  IdentityFile /root/.ssh/topleap_prod_deploy
  IdentitiesOnly yes
EOF
chmod 600 /root/.ssh/config
ssh -T git@github.com
```

GitHub should respond that authentication succeeded, even though shell access is not provided.

## One-Time Git Adoption In The Existing Live Directory

Before adopting Git, create a local safety archive of the live directory:

```bash
cd /var/www/toplede/apps
tar --exclude='toplede/apps/*/node_modules' \
  --exclude='toplede/apps/*/dist' \
  --exclude='toplede/apps/backend/uploads' \
  --exclude='toplede/apps/backend/.env' \
  --exclude='*.log' \
  -czf /root/toplede-live-before-git-$(date +%F-%H%M%S).tar.gz toplede
```

Initialize Git in the existing live directory and attach the remote:

```bash
cd /var/www/toplede/apps/toplede
git init
git remote add origin git@github.com:herg3/topleap-saas.git
git fetch origin --tags
git checkout -B main origin/main
```

Restore the production environment file if it is missing:

```bash
test -f apps/backend/.env || echo "Missing apps/backend/.env"
```

The `.env` file must stay on the server and must not be committed.

## Normal Deployment

After the one-time setup, deploy production with:

```bash
cd /var/www/toplede/apps/toplede
bash ops/scripts/deploy-production.sh
```

The script will:

```text
1. fetch latest GitHub code and tags
2. record the previous production commit in /var/www/toplede/deploy-state
3. fast-forward main or checkout the requested DEPLOY_REF
4. install dependencies
5. generate Prisma client with the project-local Prisma CLI
6. build backend
7. build owner frontend
8. build platform frontend
9. restart PM2 backend
10. validate and reload Nginx
11. call local health check
12. record the current production commit
```

If any deploy step fails after the previous commit is recorded, the script defaults to automatic code rollback. It calls `ops/scripts/rollback-production.sh` with the recorded pre-deploy commit and writes the rollback result to `/var/www/toplede/deploy-state/production.history.log`.

Disable automatic rollback only when intentionally debugging a failed deployment:

```bash
cd /var/www/toplede/apps/toplede
AUTO_ROLLBACK=false bash ops/scripts/deploy-production.sh
```

## Deploy A Specific Tag

Use `DEPLOY_REF` to deploy a tag or branch:

```bash
cd /var/www/toplede/apps/toplede
DEPLOY_REF=prod-2026-07-30-baseline bash ops/scripts/deploy-production.sh
```

Return to main with:

```bash
cd /var/www/toplede/apps/toplede
git checkout main
bash ops/scripts/deploy-production.sh
```

## Rollback Production

Failed deployments automatically attempt to roll back to the commit that was running before the deployment began.

Manual rollback is still available. Roll back to the previous production commit recorded by the last successful deployment:

```bash
cd /var/www/toplede/apps/toplede
bash ops/scripts/rollback-production.sh
```

Rollback to a specific tag or commit:

```bash
cd /var/www/toplede/apps/toplede
ROLLBACK_REF=prod-2026-07-30-baseline bash ops/scripts/rollback-production.sh
```

Rollback only covers code and frontend build output. Database rollback is separate and requires a MySQL backup restore.

## Release Tag Rule

Release tags are not created automatically by the deployment script. Create and push a tag manually before production deployment:

```bash
git tag release-YYYY-MM-DD-01
git push origin release-YYYY-MM-DD-01
```

Use the actual release date and increment the suffix for multiple releases on the same day.

## Rules

- Do not manually upload individual source files to production.
- Keep `apps/backend/.env` only on the server.
- Keep user uploads out of Git. Move them to COS in the storage migration phase.
- Commit and push every production release before deployment.
- Tag every production release before deployment.
