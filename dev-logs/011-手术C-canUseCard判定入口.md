# 011 · 手术 C（第 3 步）：canUseCard 判定入口

- 日期：2026-12-16
- 分支：`main`
- 关联：`docs\05-流程与状态机.md` §6.1、`docs\06-验收清单.md` P2（canUseCard 11 种原因）、`docs\01` F-CARD-09
- 状态：已提交

## 改了什么

| 文件 | 内容 |
|---|---|
| `src\modules\entitlement\can-use-card.ts`（新） | 纯函数 `canUseCard(card, template, ctx, graceDays=15)` + `CARD_REASON_MESSAGES`（10 种 reason 的中文文案）。按 05 §6.1 顺序判定：FROZEN（frozenUntil 未到）→ REFUNDED（status=3）→ EXPIRED（status=2）→ 次卡 status=0 → 有效期（超出宽限 → EXPIRED；宽限内 → ok + needRenew）→ STORE_NOT_ALLOWED → COURSE_TYPE_NOT_ALLOWED → COACH_MISMATCH → NO_QUANTITY → NO_BALANCE → OK |
| `src\modules\entitlement\can-use-card.spec.ts`（新） | 15 个用例覆盖各 reason、宽限期、储值卡余额、无限卡、文案表 |
| `src\modules\booking\booking.service.ts` | `create` 里原本内联的两段判断（次卡 ≤0 / expiredAt < now）换成一次 `canUseCard(...)` 调用，不通过则用 `CARD_REASON_MESSAGES[reason]` 抛 400 |

## 行为变化（review 注意）

- **过期宽限**：原来 `expiredAt < now` 立即拒绝；现在遵循 01 F-CARD-09 的 15 天宽限——宽限内返回 `ok:true, needRenew:true`（预约不拦）。
- 预约取卡时仍带 `status: 1` 过滤，所以 `status` 为 0/2/3 的卡在查询阶段就不会命中（`canUseCard` 的对应分支目前单测覆盖，实际调用走不到）。
- `validatePromotionMemberCard`（候补补位）仍保留旧的两次内联判断，未换成 canUseCard。
- `template.storeIds` / `template.courseTypes` 在 legacy `card_templates` 表上还没有对应列，目前只能由调用方（未来或测试）传入。

## 验证记录

| 命令 | 结果 |
|---|---|
| `npm run build` | 通过 |
| `npx jest --runInBand src/modules/entitlement/can-use-card.spec.ts src/modules/booking/booking.service.spec.ts` | 2 suites / **32 tests passed** |
| `npx jest --runInBand`（全量） | **29 suites passed / 2 skipped，235 tests passed / 8 skipped** |

## 待办（C 剩余）

- 冻结 / 续费 / 退卡 / 到期（写流水 + CardFreezeLog）
- `MemberCard.status` Int → 枚举（CardStatus）
- 对账任务、旧卡流水回填
- 手术 D：支付与退款
