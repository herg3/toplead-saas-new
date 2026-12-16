# 004 · 手术 B（第 3 步，切片 1）：预约落 storeId 与按门店过滤

- 日期：2026-12-16
- 分支：`feat/surgery-b-store-model`
- 关联：`docs\09` §8 手术 B 步骤 3（加 storeId 的表）；`docs\01` F-ORG-04
- 状态：**WIP，待 review，未合并 main**

## 目标

让 `booking` 写入时带上门店归属，并让预约列表可按门店过滤（B-3「按 storeId 收口」的第一刀）。

## 改动清单

| 文件 | 改动 |
|---|---|
| `src\modules\booking\booking.service.ts` | `create`：两条创建路径（候补 WAITLIST / 确认 CONFIRMED）写入 `storeId: schedule.storeId ?? null`（从排课继承门店）；`findAll`：支持 `storeId` 查询条件（`where.storeId`） |
| `src\modules\booking\dto\index.ts` | `QueryBookingDto` 增加可选 `storeId`（`@IsInt` + `@Type(() => Number)`） |
| `src\modules\booking\booking.service.spec.ts` | 增加 `prisma.booking.findMany` mock；默认排课 mock 补 `storeId: 7`；新增 2 个用例：「booking 落库继承排课 storeId」「findAll 按 storeId 过滤」 |

## 关键设计决策

- **booking.storeId 从排课（`schedule.storeId`）继承**，不接受前端传入——预约发生在哪个门店由排课决定。
- 排课本身暂时还没有写 storeId（`course.service.createSchedule` 等 5 处 `courseSchedule.create` 未处理）→ 继承到的可能是 `null`（列可空，不报错）。这是下一个切片要补的。
- `findAll` 的 `storeId` 过滤是可选的（不传则不过滤），保持旧调用方行为不变。

## 验证记录

| 命令 | 结果 |
|---|---|
| `npm run build`（backend） | 通过 |
| `npx jest --runInBand src/modules/booking/booking.service.spec.ts` | 18 tests passed（含 2 个新增） |
| `npx jest --runInBand`（全量，默认） | 24 suites passed / 1 skipped，193 tests passed / 2 skipped |

未验证：未连真库跑 booking 落库（本地库空，需要准备租户/用户/课程/排课数据）。

## 已知风险 / review 重点

- `schedule.storeId` 在现有数据里多为 null（排课创建还没落 storeId）→ 预约继承到的是 null，直到下一个切片补上「排课落 storeId」。
- `findAll` 的 storeId 过滤只是查询参数，不是权限控制（没有做「店长只能看本店」的强制约束）。

## 回滚方式

revert 本提交。
