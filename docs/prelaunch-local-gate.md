# Prelaunch Local Gate

This document records what can be closed locally before the first server launch. Items that require a real server, HTTPS, WeChat credentials, legal domains, object storage, payment credentials, or real users stay in the online launch stage.

## Command

Run from the repository root:

```bash
npm run prelaunch:local
```

For quick iteration:

```bash
npm run prelaunch:local:fast
```

The fast command skips the full backend unit test suite, but still runs the build and production artifact checks.

## Local Checks

- `git diff --check`
- `npm run audit:local-artifacts`
- `apps/backend`: `npx prisma validate`
- `apps/backend`: `npm test -- --runInBand`, unless using the fast gate
- `apps/backend`: `npm run build`
- `apps/web-owner`: `npm run build`
- `apps/web-platform`: `npm run build`
- `apps/mini-program`: `npm run build:mp-weixin`
- `apps/mini-program`: `node scripts/validate-mp-pages.cjs --forbid-dev-quick-login`

## Production Config Templates

- `apps/backend/.env.production.example`
- `apps/web-owner/.env.production.example`
- `apps/web-platform/.env.production.example`
- `apps/mini-program/.env.production.example`

The backend production validator rejects insecure default JWT values and `replace_with...` placeholders. The mini-program production build must not render the DEV quick-login block.

## Boundary

- Local mini-program development validation still uses `apps/mini-program`: `npm run build:mp-weixin:dev-login`.
- Launch/package validation must use the normal mini-program production build.
- Real WeChat login, legal domains, HTTPS, Mini Program QR codes, posters, subscription messages, WeChat Pay, refunds, object storage, CDN, monitoring, and backups remain online/server-stage closure items.
