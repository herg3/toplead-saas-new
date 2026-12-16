# 开发流程与规范（团队约定）

> 本文是项目开发流程的约定，开发前必读。业务与工程规范仍以 `docs\04-工程规范与约束.md` 为准，本文补充流程层约定。
> 每完成一个开发单元，在 `dev-logs\` 下新增一份 `NNN-<短标题>.md` 开发文档（本目录保持序号递增）。

## 1. 一个开发单元的固定流程（6 步，缺一步不算完成）

1. **计划**：先列 todo、影响文件、验收点（对应 `docs\01-PRD.md` 的需求编号，如 `F-CARD-04`）
2. **实现**：TDD —— 先写/改测试跑出红灯，再实现到绿灯；bug 先复现再修
3. **自测**：逐条记录真实命令 + 结果（失败/未跑必须如实写）：
   - 后端：`npm run build`、`npx jest --runInBand`（定向 spec；必要时全量）
   - 商家后台：`npm run build`（含 `vue-tsc`）
   - 平台后台：`npm run build`
   - 小程序：`npm run build:mp-weixin`（含页面校验）
   - 数据库：`npx prisma validate` + `npx prisma migrate`（本机 MySQL）
   - 禁止把「exit 0 但 0 passed」当成功；超时/未跑完 = 未验证
4. **开发文档**：在 `dev-logs\NNN-<短标题>.md` 写清楚（模板见 §4），方便 GPT 与人工 review
5. **本地提交**：提交信息 `feat(scope): ...` / `fix(scope): ...`；一个提交只做一件事；`schema.prisma` 变更单独提交
6. **review 与合并**：
   - 我交出「改动摘要 + 开发文档路径 + commit hash + 验证结果 + review 重点」
   - 你 + GPT review → 有问题我追加提交、重跑验证、更新开发文档
   - 你确认无误 → 合并进 `main` → 推送到 GitHub 远程仓库

## 2. 分支与远程

- 主分支：`main`（始终是可交付状态）
- 每个开发单元开 feature 分支：`feat/{module}-{short-desc}` 或 `fix/{module}-{short-desc}`
- 开发 → commit → 你确认后合并 `main` → push
- 推送到 GitHub 前需用户提供仓库地址；未确认的功能不推送

## 3. 代码规范（摘要，全文以 `docs\04-工程规范与约束.md` 为准）

- 目录/文件 kebab-case，类 PascalCase，表 snake_case 复数，API kebab-case 复数
- 分层：`controller → service → repository → dto/vo`（新代码按此分层；废案遗留的 service 直调 Prisma 逐步收口）
- 统一响应格式；错误码集中在 `common\error-codes.ts`；DTO 用 class-validator
- 金额 `Decimal(10,2)`（禁止 number 参与计算）；时间存 UTC；日志结构化 + 脱敏（手机号 `138****0000`）
- 禁止清单 20 条（`docs\04-工程规范与约束.md` §10）严格执行：不从请求头/query/body 读 tenantId、查询必须带 tenantId、不直接改卡余额、状态只走迁移方法、无 `any`/`console.log`、无 `onDelete: Cascade`、无物理删除等
- 测试：测试名带需求编号（`F-CI-03 ...`）；跨租户越权必测；幂等必测
- 提交：`feat(card): 新增退卡申请接口`；禁止提交 `.env`、证书、密钥

## 4. 开发文档模板（`dev-logs\NNN-<短标题>.md`）

```md
# NNN · <标题>

- 日期：YYYY-MM-DD
- 分支：feat/xxx
- 关联需求：F-XXX-NN / 文档章节
- 状态：待 review

## 目标
一段话说明要解决什么问题、达成什么结果。

## 改动清单
| 文件 | 改动 | 说明 |
|---|---|---|

## 关键设计决策
- 决策 + 理由（含放弃的方案）

## 接口/契约变更
（路由、DTO、响应、错误码、schema 变更）

## 验证记录
| 命令 | 结果 |
|---|---|
| `npm run build` | exit 0 |
| `npx jest --runInBand ...` | N suites / N tests passed |

未验证项：（写清楚为什么没跑）

## 已知风险 / review 重点
- 建议 GPT review 时重点看：...

## 回滚方式
```

## 5. 环境

- 本机 MySQL 8（`D:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe`）+ Redis（127.0.0.1:6379 已在跑）
- 后端 `.env` 见 `apps\backend\.env.example`（`.env` 不入库）
