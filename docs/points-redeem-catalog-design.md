# Points Redeem Catalog Design

## Goal

Extend points spending from coupon exchange and mall checkout deduction to a configurable redeem catalog. A tenant can publish point redeem items for courses, member cards, activity seats, and physical mall products. Users redeem with points in the mini program, and the system fulfills into existing business objects.

## Scope

- Owner admin can manage redeem items:
  - `COURSE`: grants `CourseEntitlement`.
  - `MEMBER_CARD`: creates `MemberCard`.
  - `ACTIVITY`: creates a valid `ActivityRegistration`.
  - `PHYSICAL`: creates a paid mall order for shipment.
- User mini program can view redeem items, redeem, and view redeem orders.
- Every redemption writes a negative `PointRecord`.
- Existing coupon redemption and mall checkout point deduction remain available.

## Fulfillment Rules

- Course redemption validates the course is active, then creates a course entitlement with `sourceType = POINT_REDEEM`. Booking continues to consume the entitlement through the existing booking flow.
- Member card redemption validates the card template is active, then creates a real member card with `saleSource = POINT_REDEEM` and `saleAmount = 0`. It does not trigger member-card purchase points again.
- Activity redemption validates the activity is active, checks capacity, and creates or restores an active registration. Points redemption means the user already owns the seat; paid activities are marked `PAID`.
- Physical product redemption validates mall/product/SKU availability and stock, then creates a `PAID` mall order with `paymentMethod = POINTS`. A shipping address is required.

## Stock And Limits

- `stockLimit = null` means unlimited catalog stock.
- `redeemedCount` tracks fulfilled redemptions.
- `perUserLimit = 0` means unlimited per user.
- Fulfillment and point deduction run in a single transaction.

## Current Check-In And Invite Status

- Daily check-in is already implemented at `POST /coupon/my/check-in`, with mini-program entry on the user point records page.
- Invite points are currently wired to coach sale-code purchase attribution via `INVITE_NEW_CUSTOMER`. General user-to-user invite/fission is not yet a complete flow.

## Verification

- `apps/backend`: `npx prisma validate`
- `apps/backend`: `npm run prisma:push`, `npm run prisma:generate`
- `apps/backend`: `npm run build`
- `apps/web-owner`: `npm run build`
- `apps/mini-program`: `npm run build:mp-weixin:dev-login`
- `git diff --check`
