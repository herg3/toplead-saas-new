# Redis Architecture Cache Design

## Goal

Current backend has only local in-process caching for WeChat access tokens and local timers for some background scans. This is enough for single-instance local development, but it does not scale cleanly to multi-instance deployment and it cannot share cache state across processes. This feature adds a conservative Redis first slice for cache and lightweight coordination.

## Scope

### P0 Scope

- Add backend Redis infrastructure based on `ioredis`.
- Keep Redis optional through `REDIS_ENABLED`.
- Provide a small Redis service abstraction with:
  - string `get/set/del`
  - JSON `getJson/setJson`
  - TTL support
  - `setNx` lock support
  - lock release helper
- Keep graceful degradation:
  - if Redis is disabled or unavailable, core business flows still run
  - cache miss falls back to current direct business logic
  - lock acquisition failure only skips the duplicated background scan, not the whole app
- Replace WeChat access token local process cache with Redis-backed shared cache plus local memory fallback.
- Add Redis distributed lock around course-group expired-session scan.

### P1 Candidate Scope

- Public read cache for high-read tenant content:
  - public theme
  - public course list
  - public activity list
  - public product list/detail
  - public agreement current version
- Add cache invalidation hooks after owner admin mutations.

### Implemented P1 Scope

- Added `PublicCacheService` in `src/common/redis/` to centralize public-cache keys, TTLs, and JSON read-through behavior.
- Added Redis prefix deletion support through `RedisService.deleteByPrefix()` using `SCAN` plus raw `DEL`.
- Cached these anonymous public read paths:
  - `GET /theme/public`
  - `GET /course/public/schedule`
  - `GET /course/public/schedule/:id`
  - `GET /activities/public`
  - `GET /activities/public/:id`
  - `GET /mall/public/config`
  - `GET /mall/public/categories`
  - `GET /mall/public/products`
  - `GET /mall/public/products/:id`
  - `GET /mall/public/products/:id/reviews`
  - `GET /agreements/public/:type`
- Left logged-in user-enhanced public activity reads uncached:
  - `GET /activities/my/public`
  - `GET /activities/my/public/:id`

### Public Cache TTLs

- theme: 600 seconds
- course public schedule list/detail: 120 seconds
- activity public list/detail: 120 seconds
- mall public config/categories: 600 seconds
- mall public products/detail: 180 seconds
- mall public product reviews: 120 seconds
- agreement public current version: 1800 seconds

### Explicitly Out Of Scope

- Redis as source of truth for money, points, inventory, commission, entitlement, or card state.
- Replacing MySQL transactional writes.
- Queue system, delayed job framework, or pub/sub event bus.
- Session storage migration.

## Data And Keys

### Redis Key Prefix

Use `toplede:` as the fixed prefix. All feature keys must remain namespaced.

### Initial Keys

- `toplede:wechat:access-token:{appid}`
  - value: token string
  - ttl: `expires_in - 300`, minimum 60 seconds
- `toplede:lock:course-group-expire-scan`
  - value: random lock token
  - ttl: slightly larger than one scan window, default 90 seconds
- `toplede:public-cache:theme:tenant:{tenantId}`
- `toplede:public-cache:course-schedule:tenant:{tenantId}:...`
- `toplede:public-cache:activity:tenant:{tenantId}:...`
- `toplede:public-cache:mall:tenant:{tenantId}:...`
- `toplede:public-cache:agreement:type:{type}`

## Invalidation

- Theme:
  - owner theme auto-approve after `ThemeService.updateThemeConfig()`
  - platform/manual content audit approval in `ThemeAuditService.audit()`
  - tenant platform-side feature or status updates in `TenantService.update()/updateFeatures()/toggleStatus()`
  - theme invalidation also clears mall public cache because mall public config embeds tenant theme fields
- Course public schedule:
  - course create/update/remove
  - schedule create
  - batch create schedule
  - single/future/series schedule update
  - suspend schedule
  - cancel schedule
- Activity public:
  - activity create/update/status/remove
  - registration/user-state changes are not cached in this slice
- Mall public:
  - mall settings
  - category create/update/remove
  - product create/update/remove
  - review audit/reply
  - tenant feature/status updates and theme changes
- Agreement public:
  - agreement auto-approve submit
  - platform content-audit manual approve

## Failure Strategy

- `REDIS_ENABLED=false`:
  - Redis client is not created
  - service methods return cache miss / no-op semantics
- Redis connection failure after startup:
  - cache reads are treated as misses
  - cache writes are skipped
  - background lock acquisition returns false, so duplicate scanners are avoided only when Redis is healthy
- WeChat token cache:
  - prefer Redis
  - fall back to local memory cache in the current process
- Course-group expire scan:
  - local in-process reentry guard still remains
  - Redis lock adds cross-process protection when available

## Config

Add:

- `REDIS_ENABLED=false`
- `REDIS_HOST=127.0.0.1`
- `REDIS_PORT=6379`
- `REDIS_PASSWORD=`
- `REDIS_DB=0`
- `REDIS_KEY_PREFIX=toplede`
- `REDIS_CONNECT_TIMEOUT_MS=3000`

Production notes:

- Redis is optional in first launch, but enabling it is recommended before moving to multi-instance deployment.
- `REDIS_ENABLED=true` requires a real host and numeric port.
- Do not store business truth only in Redis.

## Code Placement

- `apps/backend/src/common/redis/redis.module.ts`
- `apps/backend/src/common/redis/redis.service.ts`
- `apps/backend/src/common/redis/public-cache.service.ts`
- `apps/backend/src/common/redis/redis.service.spec.ts`

## Verification

- `apps/backend`: `npm install`
- `apps/backend`: `npm test -- --runInBand src/common/redis/redis.service.spec.ts src/modules/course-group/course-group.service.spec.ts`
- `apps/backend`: `npm test -- --runInBand src/common/redis/redis.service.spec.ts src/modules/platform/agreement.service.spec.ts src/modules/activity/activity.service.spec.ts src/modules/mall/mall.service.spec.ts src/modules/course/course.service.spec.ts`
- `apps/backend`: `npm run build`
- `git diff --check`

## Constraints

- Redis feature code must not block auth, booking, card purchase, or other business flows when Redis is unavailable.
- Distributed locks must always use unique lock values and compare-on-release semantics.
- New env vars must be covered by `env.validation.ts` and `env.validation.spec.ts`.
- Redis first slice should stay backend-only. No frontend changes in this round.
