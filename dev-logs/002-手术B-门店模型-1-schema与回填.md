# 002 · 手术 B（第 1 步）：Store 门店模型 — schema 与存量回填

- 日期：2026-12-16
- 分支：`feat/surgery-b-store-model`（基于 `main`，与手术 A 分支不冲突：A 不改 schema）
- 提交：`2014d99`（schema）、`a02354a`（回填）
- 关联：`docs\09-废案复用与改造方案.md` §8 手术 B（步骤 1、2、3）、§3.2；`docs\00` D5
- 状态：**WIP，待 review，未合并 main**

## 目标

把废案「Tenant = 门店」升级为「Tenant = 品牌 → 1:N Store = 门店」的第一步：

1. 新建 `Store` 模型
2. 给需要归属门店的表加 `storeId`
3. 提供**幂等**的存量回填：每个现有租户生成一家默认门店（`inviteCode` 平移），存量记录挂到默认门店上

## 改动清单

| 文件 | 改动 |
|---|---|
| `apps\backend\prisma\schema.prisma` | 新增 `model Store`（id, tenantId, name, code, address, phone, businessHours, inviteCode @unique, status, createdAt, updatedAt；`@@unique([tenantId, code])`、`@@index([tenantId, status])`、`@@map("stores")`）；`Tenant` 加 `stores Store[]`；给 `TenantUser`、`Coach`、`CourseSchedule`、`Booking`、`MemberCard` 加 `storeId Int?` + `store Store?` 关联 + `@@index([storeId])`（44 行新增，model 数 50 → 51） |
| `apps\backend\src\prisma\store-backfill.ts`（新） | `backfillStores(prisma)`：为每个租户建默认门店（`code='S001'`，`inviteCode` 从 Tenant 平移）并把该租户下 `storeId=null` 的 TenantUser / Coach / CourseSchedule / Booking / MemberCard 挂到默认门店；幂等（已有门店的租户不再创建、已填的 storeId 不覆盖） |
| `apps\backend\prisma\backfill-stores.ts`（新） | CLI 入口：`npx ts-node prisma/backfill-stores.ts`（需 DATABASE_URL） |
| `apps\backend\src\prisma\store-backfill.db.spec.ts`（新） | 真库测试（`TENANT_DB_TEST=1` 才跑）：每个租户生成默认门店并平移 inviteCode；重复执行不会再建第二家 |

## 关键设计决策

- **`storeId` 先做成可选 `Int?`**：废案现有代码（booking 创建、memberCard 开卡、排课等）不写 storeId；做成必填会立刻破坏全部写路径。等 B 的后续步骤把服务层按门店收口时再收紧。
- `Store.code` 默认 `'S001'`（`@@unique([tenantId, code])` 下每租户唯一）。
- `Tenant.inviteCode` 保留（回填时平移到 Store.inviteCode），未删除原字段（遵循「只加不改语义」）。
- 没有建 `StoreStaff`（09 §3.2 提到的多店员工-角色表）——本步先只做租户下 1:N 门店的事实；员工归属先用 `TenantUser.storeId`（09 §8 B 步骤 3 的写法）。
- `Order` / `PaymentOrder` / `PaymentNotifyLog` 表在当前 schema 里还不存在（手术 D 再建），故未加 storeId。

## 数据库变更

- `prisma db push` 到本地 3307 实例：新增 `stores` 表 + 5 张表加 `storeId` 列（nullable）。
- `npx prisma validate` 通过；`npx prisma generate` 成功。

## 验证记录

| 命令 | 结果 |
|---|---|
| `npx prisma validate`（带 DATABASE_URL） | valid |
| `npx prisma generate` | Generated（v5.22.0） |
| `npx prisma db push --skip-generate`（本地 3307） | 同步完成 |
| `npm run build`（backend） | 通过 |
| `TENANT_DB_TEST=1 … npx jest --runInBand src/prisma/store-backfill.db.spec.ts` | 2 tests passed（回填 + 幂等） |
| `npx jest --runInBand`（默认全量，main 基线） | 23 passed / 1 skipped（db spec），186 passed / 2 skipped |

未验证：没有真实存量数据（本地库是空库）→ 回填跑在空库上是 0 变更，回填的真实数据校验只能等用户环境验证。

## 已知风险 / review 重点

- `storeId` 用可空是为了不破坏旧写路径——请 review 是否接受（后续 B 步骤会收紧为必填）。
- 09 §3.2 的 `StoreStaff` 未建；若坚持按「员工可跨店 → 多对多」模型，需要再补表（当前是 TenantUser 单店字段）。
- doc 02 §4.1 的 Store 有 `latitude/longitude/qrCode` 字段，doc 09 的 Store block 没有——本步按 09 的 block 建，没加经纬度/门店码字段（待办）。
- `storeId` 加完后，现有服务层还没按门店过滤（B 后续：按 storeId 收口列表/权限、前端门店切换器）。

## 回滚方式

分支未合并 main：删除分支或 revert `2014d99`、`a02354a`；DB 侧 `storeId` 为可空列，drop 无数据风险。
