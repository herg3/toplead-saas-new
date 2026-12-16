# 项目结构清理审计

## 已确认的产物边界

- 根 `.gitignore` 已忽略 `*.log`、`*.out.log`、`*.err.log`、`dist/`、`uploads/` 和 `apps/backend/uploads/`。
- 本轮新增忽略 `apps/mini-program/src_backup_before_*/`，防止后续继续提交小程序源码备份目录。
- 当前工作区没有未提交业务代码变更。

## 已跟踪但不应长期留在源码仓库的内容

- `apps/backend/uploads/**`：当前有 64 个已被 Git 跟踪的上传样例/运行数据文件。
- `apps/mini-program/src_backup_before_*`：当前有 254 个已被 Git 跟踪的历史备份文件。
- 这些文件已经进入 Git 跟踪，`.gitignore` 只能阻止新增同类文件，不能自动移除历史跟踪文件。

## 本轮不直接删除的原因

- 上传目录可能包含用户仍需保留的本地演示数据。
- 小程序备份目录虽然应从源码边界移除，但删除 254 个 tracked 文件属于大范围破坏性变更。
- 按当前执行规则，删除或移动这些文件前必须由用户确认目标路径和保留策略。

## 建议的后续清理步骤

1. 用户确认 `apps/backend/uploads/**` 是否需要保留备份。
2. 如需保留，先复制到仓库外部备份目录或对象存储迁移目录。
3. 用户确认后，从 Git 中移除 `apps/backend/uploads/**` 和 `apps/mini-program/src_backup_before_*/`。
4. 执行 `git status --short --branch` 和 `git diff --check`。
5. 执行最小构建验证：后端构建、小程序构建。

## 建议删除范围

- `apps/backend/uploads/**`
- `apps/mini-program/src_backup_before_earliest_rollback_20260411_220028/**`
- `apps/mini-program/src_backup_before_restore_20260411_215014/**`
