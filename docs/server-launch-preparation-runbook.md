# Server Launch Preparation Runbook

Last updated: 2026-06-02

## Goal

Move the project from "local prelaunch closure complete" to "first production environment ready for smoke validation".

This stage starts after the local gate has passed and focuses on real server, HTTPS, WeChat legal-domain, production secrets, deployment, and online acceptance.

## Current State

Local closure is already complete:

- root `npm run prelaunch:local` passed
- backend Prisma validation, unit tests, and build passed
- `apps/web-owner` production build passed
- `apps/web-platform` production build passed
- `apps/mini-program` production build passed
- production mini-program artifact validation passed

What is still not closed locally:

- real domain and HTTPS
- real WeChat Mini Program credentials
- online MySQL / Redis / object storage / CDN
- WeChat login and phone authorization on real devices
- WeChat Pay, refunds, callback verification, and reconciliation
- online monitoring, backup, alerting, and rollback drills

## Recommended First-Launch Topology

- `owner.example.com` -> merchant admin static site on the same server
- `platform.example.com` -> platform admin static site on the same server
- `api.example.com` -> backend API on the same server
- backend runs with `PM2`
- MySQL runs in `Docker` with host-mounted persistence
- Tencent Cloud `COS` is the target public asset store
- Redis optional for first launch, recommended when online traffic or background jobs grow

## Existing Repo Assets

- backend production env template:
  - `apps/backend/.env.production.example`
- owner admin production env template:
  - `apps/web-owner/.env.production.example`
- platform admin production env template:
  - `apps/web-platform/.env.production.example`
- mini-program production env template:
  - `apps/mini-program/.env.production.example`
- PM2 template:
  - `ops/pm2/ecosystem.production.template.cjs`
- production Nginx template:
  - `ops/nginx/toplede.production.conf.template`

## Launch Workstreams

### 1. Cloud Resource Preparation

Required:

- domain
- ICP filing if serving mainland China traffic
- SSL certificate
- 1 Linux application server
- COS bucket
- CDN acceleration

Optional but recommended:

- managed Redis
- cloud monitoring / alerting
- automated database backup snapshots

### 2. Production Secret and Env Preparation

Prepare real values for:

- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `WECHAT_APPID`
- `WECHAT_SECRET`
- `CORS_ORIGIN`
- object storage keys and bucket config after COS is enabled

Important backend production constraints already enforced by code:

- placeholder secrets such as `replace_with...` cannot boot in production
- `CORS_ORIGIN` cannot be `*`
- `UPLOAD_PUBLIC_ACCESS=true` is rejected in production
- if local upload is temporarily kept in production, `UPLOAD_LOCAL_PRODUCTION_ACK=true` must be explicit

### 3. Build and Artifact Preparation

Run before packaging:

```bash
npm run prelaunch:local
```

Build targets:

```bash
cd apps/backend
npm run build

cd ../web-owner
npm run build

cd ../web-platform
npm run build

cd ../mini-program
npm run build:mp-weixin
```

### 4. Database Initialization

Current backend repository does not include a Prisma migrations directory.
The current deployment path is schema sync plus seed:

```bash
cd apps/backend
npx prisma validate
npx prisma db push
npm run prisma:seed:prod
```

Notes:

- back up the production database before every schema push
- fill `PLATFORM_ADMIN_*` and optional `INITIAL_TENANT_*` values before running the production seed
- do not run local demo seed (`prisma/seed.ts`) against production

### 5. Server Bootstrap

Recommended baseline:

- Ubuntu 22.04 LTS
- Node.js 20 LTS
- Nginx
- PM2
- Docker Engine + Docker Compose plugin
- MySQL client tools

Backend process:

- use `ops/pm2/ecosystem.production.template.cjs`
- run backend on internal `127.0.0.1:3000`
- expose public traffic only through Nginx

Database process:

- use `ops/docker/docker-compose.mysql.template.yml`
- bind MySQL to `127.0.0.1:3306`
- persist data to host directories under `/data/toplede/mysql`

### 6. Reverse Proxy and Static Hosting

Use:

- `owner.example.com` -> static `apps/web-owner/dist`
- `platform.example.com` -> static `apps/web-platform/dist`
- `api.example.com` -> reverse proxy to backend

Reference template:

- `ops/nginx/toplede.production.conf.template`

### 7. WeChat Console Configuration

Must be completed online:

- request legal domain -> `https://api.example.com`
- upload/download legal domains if COS/CDN is used
- privacy agreement / required compliance fields
- production mini-program package upload from `apps/mini-program/dist/build/mp-weixin`

### 8. Online Smoke Checklist

Minimum smoke after first deploy:

1. backend `/api/health`
2. platform admin login
3. owner admin login
4. mini-program login on real device
5. tenant switching and role boundary checks
6. member card purchase flow without payment edge cases
7. booking flow
8. customer profile read/write
9. coach sales page read path
10. one upload path if object storage is enabled

### 9. Rollback Preparation

Before first public release, prepare:

- previous backend package retention
- previous frontend dist retention
- database snapshot
- rollback command owner
- rollback contact / operator

## Recommended Execution Order

1. buy domain / server / COS / CDN / SSL
2. complete ICP and DNS
3. prepare production env files from repo templates
4. bootstrap Linux server, Node, Nginx, PM2, Docker
5. bring up MySQL Docker with host-mounted persistence
6. deploy backend and run `prisma db push`
7. run `prisma:seed:prod`
8. deploy owner admin and platform admin static sites
9. configure backup cron and cloud disk snapshots
10. configure WeChat legal domains and upload mini-program production build
11. run online smoke
12. enable external traffic

## Acceptance Criteria

This stage is done only when all of the following are true:

- real HTTPS domains are reachable
- backend boots with production env without placeholder values
- MySQL schema is applied and production seed completes
- owner admin and platform admin open correctly through public domains
- mini-program can call the real API through the legal HTTPS domain
- one full role-based smoke pass succeeds
- monitoring, logs, and backup paths are confirmed

## Explicit Boundaries

This runbook does not claim these are already complete:

- real WeChat Pay
- refunds
- payment callback verification
- actual Tencent COS upload adapter and production object-storage migration of all historical local uploads
- online load testing
- disaster recovery drills
