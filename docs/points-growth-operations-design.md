# Points Growth Operations Design

## Goal

The existing points system has `PointRecord`, user balance, coupon redemption, and manual adjustment. This feature adds configurable earning rules and a merchant admin module for points operations.

## P0 Scope

- Add tenant-scoped `PointRewardRule`.
- Add owner APIs for point rules, point records, point stats, and manual adjustment.
- Add idempotent automatic point awarding for `BOOKING_VERIFIED`, `CLASS_COMPLETED`, `MEMBER_CARD_PURCHASED`, `INVITE_NEW_CUSTOMER`, `ACTIVITY_REGISTERED`, `ACTIVITY_PAID`, and `DAILY_CHECKIN`.
- Keep `BIRTHDAY_CARE` and `ACTIVITY_COMPLETED` configurable first; they will be wired when birthday subscription tasks and activity completion state are implemented.
- Add a merchant admin page at `/points`.
- Add a mini-program daily check-in action on the user point records page.

## P1 Scope

- Add `MALL_ORDER_COMPLETED` as a configurable earning rule. Mall checkout stores the current reward points as an order snapshot; order completion writes the same snapshot to `PointRecord` so checkout display and ledger stay consistent.
- Add a mini-program task center on the point records page. Tasks are derived from enabled `PointRewardRule` rows and current user records, without adding a new task table in this round.
- Add streak check-in display. Consecutive days are computed from `daily_checkin` records with local `yyyyMMdd` `relatedId`.
- Add owner reports:
  - Source breakdown: positive and negative points by record type.
  - Redemption conversion: redeem item exposure through configured items, fulfilled order count, consumed points, and stock usage.
- Keep `BIRTHDAY_CARE` visible as a configurable task and rule. Real birthday subscription dispatch still depends on WeChat subscription template, user authorization, openid, and a scheduled birthday workflow.
- Keep `ACTIVITY_COMPLETED` visible as a configurable task and rule. Real automatic award waits for a true activity attendance/completion state; current activity module only has publish status, registration, review, and payment.

## Data Rules

`PointRewardRule` stores one rule per tenant and event type. Fields:

- `eventType`: event code.
- `points`: awarded points.
- `maxPerDay`: per-user daily award count limit, `0` means unlimited.
- `maxPerMonth`: per-user monthly award count limit.
- `maxPerUser`: per-user lifetime award count limit.
- `totalLimit`: global rule award count limit.
- `issuedCount`: successful award count.
- `isEnabled`: feature switch.
- `description`: display and ledger copy.

Point changes still write to `PointRecord`. The record `type` uses the lowercase event type. `relatedId` points to the business object when available.

## Idempotency

- When a business event has `relatedId`, award checks `tenantId + userId + type + relatedId` before creating a record.
- Daily check-in uses local `yyyyMMdd` as `relatedId`.
- Repeated status updates must not duplicate points.
- Failed or disabled point rules must not block the main business transaction.

## Admin Module

The owner admin page contains:

- Summary cards: issued points, consumed points, net balance, point users.
- Rule table: edit event points, limits, enable/disable.
- Ledger table: filter by user, type, positive/negative direction.
- Manual adjustment dialog.
- P1 report section: source breakdown and redemption conversion.

## Mini-Program Task Center

The user point records page contains:

- Current balance.
- Continuous check-in days and today's check-in state.
- Daily check-in task with immediate action.
- Earning tasks based on enabled rules, including booking, class completion, member card purchase, invite, activity, birthday care, and mall order completion.
- Task status is derived from records where possible. Tasks that need an external workflow show a pending status and do not fake completion.

## Mall Reward Migration

The old mall reward was `floor(payAmount)` at order creation and manual point record creation at receipt confirmation. P1 changes this to:

- `PointRewardRule.eventType = MALL_ORDER_COMPLETED` controls reward points.
- Order creation stores `MallOrder.pointReward` from the current enabled rule.
- Receipt confirmation uses the stored `pointReward` to create one idempotent `mall_order_completed` record related to the order ID.
- If the snapshot is `0`, no reward is issued.
- Point award failure must not block receipt confirmation.

## Verification

- `apps/backend`: `npx prisma validate`
- If schema changed: `npm run prisma:push`, `npm run prisma:generate`
- `apps/backend`: `npm run build`
- `apps/web-owner`: `npm run build`
- If mini-program changes: `apps/mini-program`: `npm run build:mp-weixin:dev-login`
- `git diff --check`
