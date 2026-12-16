# 005 · 合并手术 A 到 main + B-3 切片 2（排课落 storeId）+ 启动冒烟

- 日期：2026-12-16
- 分支：`main`（合并 A）、`feat/surgery-b-store-model`（合并 main 后继续 B）
- 提交：`69d8b59`（merge A → main）、`4191379`（B-3 切片 2）
- 状态：已推送 origin

## 1. 手术 A 合入 main

- `git merge --no-ff feat/surgery-a-tenant-isolation` → `69d8b59`，无冲突。
- 合并后 main 上验证：`npm run build` 通过；`npx jest --runInBand` 26 suites passed / 1 skipped（db spec），207 tests passed / 6 skipped。
- 已 push：`origin/main` → `69d8b59`。
- 说明：原计划等用户 + GPT review 后再合并；本次用户指示「一直开发，到我可以真机验收的程度，中间如果需要 codex 复核，直接调用」。
  尝试用 `codex review --base main`（codex-cli 0.153.4）复核，**失败**：中转 `https://blackaicoding.com/v1/responses` 返回 404（配置 `wire_api="responses"`，尝试 `-c model=gpt-5.5` 同样 404；`wire_api="chat"` 新版 CLI 已不支持）。codex 复核未完成，需用户修好中转或换复核方式。

## 2. 分支同步

- `feat/surgery-b-store-model` 合并 `main`（`--no-ff`），无冲突；B 分支从此包含手术 A 的改动。

## 3. 手术 B-3 切片 2：排课创建落 storeId（4191379）

| 文件 | 改动 |
|---|---|
| `src\modules\store\store-resolver.ts`（新） | `resolveTenantStoreId(prisma, tenantId)`：取租户默认门店（id 最小那家），无门店返回 null |
| `src\modules\course\course.service.ts` | `createSchedule` 与 `batchCreateSchedule` 的 `courseSchedule.create` 写入 `storeId`（批量在外层解析一次，不在循环里查） |
| `src\modules\coach\coach.service.ts` | 教练排课两个创建点写入 `storeId`（批量同理，循环外解析） |
| `src\modules\schedule-series-rule\schedule-series-rule.service.ts` | 周期排课生成的 `courseSchedule.create` 写入 `storeId`（事务外解析） |
| `course.service.spec.ts`、`coach.service.spec.ts` | prisma mock 补 `store.findFirst` |

效果：排课开始有 storeId → 预约 `storeId: schedule.storeId ?? null` 能继承到真实门店。

## 4. 启动冒烟（本地 MySQL 3307 + Redis 关闭）

- `node dist/main.js` 启动成功。
- `GET /api/health` → 200，`{"status":"ok", ..., "database":{"status":"ok","latencyMs":2}}`。
- `GET /api/theme/public?tenantId=1` → 404（空库无数据，符合预期）；
- `GET /api/theme/public`（不带 tenantId）→ 400（参数校验，符合预期）。
- 冒烟完已停掉该进程。

## 验证记录

| 命令 | 结果 |
|---|---|
| main 上 `npm run build` / `npx jest --runInBand` | 通过 / 26 suites passed、207 tests passed（6 skipped） |
| B 分支 `npm run build` | 通过 |
| B 分支 `npx jest --runInBand` | 27 suites passed / 2 skipped，214 tests passed / 8 skipped |
| 启动冒烟 /api/health | 200，database ok |

## 已知风险 / 待办

- codex 复核不可用（中转 404）。
- `storeId` 仍为可空；权限矩阵（StoreStaff / MANAGER / FRONT_DESK）、前端门店切换器未做。
- 真机验收还缺：seed 测试账号/租户/门店数据、启动手册（前后端怎么起 + 演示账号）。
