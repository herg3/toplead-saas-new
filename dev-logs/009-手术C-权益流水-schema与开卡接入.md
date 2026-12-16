# 009 · 手术 C（第 1 步）：权益流水 — schema + EntitlementService + 开卡接入

- 日期：2026-12-16
- 分支：`main`
- 关联：`docs\09-废案复用与改造方案.md` §8 手术 C、`docs\00` 铁律二
- 状态：已合并 main（本地已 db push & 实测）

## 改了什么

### C-1 schema

| 变更 | 内容 |
|---|---|
| 新枚举 `LedgerType` | ISSUE / RENEW / CONSUME / REFUND / FREEZE / UNFREEZE / EXPIRE / TRANSFER / ADJUST |
| 新表 `entitlement_ledger` | `EntitlementLedger`：tenantId、storeId、memberCardId、memberId、type、deltaQty、deltaBalance、balanceQtyAfter、balanceAmountAfter、refType/refId、`idempotencyKey @unique`、operatorType/operatorId、remark、createdAt（无 updatedAt——只增不改） |
| 新表 `card_freeze_logs` `member_violations` | 冻结记录、no-show 违约（先建表，逻辑后续） |
| `member_cards` 新字段 | `remainingBalance Decimal?`、`paidUnitPrice Decimal?`、`frozenUntil DateTime?`、`frozenDaysUsed Int @default(0)`、`boundCoachId Int?` |
| `CardType` 枚举 | 加 `STORED_VALUE`（储值卡） |

未做（C 后续）：`MemberCard.status Int → CardStatus 枚举`（资损核心改造，放下一步做）、冻结/续费/退卡写路径迁移、对账任务。

### C-2 服务与接入

| 文件 | 改动 |
|---|---|
| `src\modules\entitlement\entitlement.service.ts`（新） | `apply(input)`：事务内幂等键查重（命中返回首次流水）→ 取卡（租户内）→ 次数/余额变化校验（不足抛 400）→ 更新 `member_cards` 缓存列 → 写 `entitlement_ledger`（含变动后快照） |
| `src\modules\entitlement\entitlement.module.ts`（新） | 模块导出 `EntitlementService`，已注册进 `app.module.ts` |
| `src\modules\entitlement\entitlement.service.spec.ts`（新） | 7 个用例：ISSUE 注入、幂等、次数不足、卡不存在 404、储值卡扣余额、余额不足、期限卡（remainingTimes=null） |
| `src\modules\member\member.service.ts` | `createMemberCard`、`purchaseMemberCard`：建卡时 `remainingTimes` 初始化为 `template.times == null ? null : 0`，随后调 `entitlementService.apply({type: ISSUE, deltaQty: template.times ?? 0, idempotencyKey: 'card-issue:<cardId>'})` 完成加次；`MemberService` 构造注入 `EntitlementService` |
| `src\modules\member\member.module.ts` | imports 加 `EntitlementModule` |
| `src\modules\member\member.service.spec.ts` | 构造加 `entitlementService` mock |

## 验证记录

| 检查 | 结果 |
|---|---|
| `prisma validate` / `generate` / `db push --skip-generate`（3307） | 通过（表/列已建；generate 需先停后端，Windows 下 DLL 被占用会 EPERM） |
| `npm run build` | 通过 |
| `npx jest --runInBand src/modules/entitlement/entitlement.service.spec.ts` | 7 tests passed |
| `npx jest --runInBand src/modules/member/member.service.spec.ts` | 12 tests passed |
| `npx jest --runInBand`（全量） | **28 suites passed / 2 skipped，221 tests passed / 8 skipped** |
| 真机 HTTP：`POST /api/member/card {userId:5,templateId:1}` | 201，新卡 id=3（创建瞬间 remainingTimes=0） |
| 真库核对 | `member_cards.id=3` → `remainingTimes=10, storeId=3, status=1`；`entitlement_ledger` 新增：`id=1, memberCardId=3, memberId=5, type=ISSUE, deltaQty=10, balanceQtyAfter=10, idempotencyKey=card-issue:3, remark=开卡` |

## 已知风险 / review 重点

- **开卡响应里的 `remainingTimes` 是 0**（响应体是 create 后的对象；apply 之后应为 10）——前端若读该字段会看到 0，后续可在返回前重新查询卡，或调整 DTO。
- 旧数据（此前的卡 id=1/2）没有流水；后续要对账/回填流水。
- 尚未把消课（booking 扣次）、取消回补等写路径迁移到 `EntitlementService.apply`（还在 legacy 直接改 `remainingTimes`）——下一步。
- `MemberCard.status` 仍是 Int（1 正常 0 用完 2 过期 3 退款），没改枚举。
- 没有 `entitlement_ledger` 禁止 update/delete 的数据库层约束（仅靠约定 + review）。
