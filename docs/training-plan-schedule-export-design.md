# 训练计划与课表导出开发设计

## 目标

- 首页右侧“我的会员”改为“训练计划”，用户点击后查看当前门店课程对应的训练计划。
- 训练计划按课程归类，用户可进入计划详情查看课程目标、训练内容和教练建议。
- 教练端在课程详情中维护自己负责课程的训练计划。
- 课程页增加“导出本周课表”，把本周课程以图片形式导出，方便用户保存和转发。

## 后端设计

### 数据模型

新增 `TrainingPlan`：

- `tenantId`：租户隔离。
- `coachId`：负责更新计划的教练。
- `courseId`：所属课程，必填。
- `title`：计划标题。
- `goal`：训练目标。
- `content`：计划内容。
- `coachNote`：教练补充建议。
- `status`：`ACTIVE` / `ARCHIVED`。
- `updatedBy`：最后更新人用户 ID。

### 接口

- `GET /training-plans/my`：会员查看当前门店已启用课程的训练计划列表。
- `GET /training-plans/my/:id`：会员查看当前门店课程训练计划详情。
- `GET /coach/my/training-plans?courseId=xx`：教练查看自己负责课程的训练计划。
- `POST /coach/my/training-plans`：教练为自己负责的课程新增或覆盖训练计划。
- `PUT /coach/my/training-plans/:id`：教练更新自己可管理的计划。

### 权限

- 会员端使用 `JwtAuthGuard`，返回当前租户内已启用课程的有效训练计划。
- 教练端使用 `CoachAuthGuard`，写入前校验当前教练是否负责该课程。
- 课程责任判定首版采用：`allowedCoachIds` 包含当前教练；若未配置授权教练列表，则允许课程主教练或未设置主教练的课程由当前教练维护。

## 小程序设计

### 用户端训练计划

- 新增 `pages/user/training-plan/index`：列表页，按课程分组。
- 新增 `pages/user/training-plan-detail/index`：详情页，展示计划目标、内容、教练建议和更新时间。
- 首页入口文案：`训练计划`，副标题：`课程目标`，图标使用现有 `AppIcon` 规范。

### 教练端训练计划

- 课程详情页新增“课程训练计划”区块。
- 新增 `pages/coach/training-plan-edit/index`：教练选择课程、填写标题、目标、内容和建议后保存。

### P0-6 训练计划模板库首版

目标：

- 降低教练重复维护课程训练计划的成本。
- 教练可以把常用训练安排沉淀为模板，在维护课程训练计划时快速套用。
- 模板首版只归属于当前教练，暂不做跨教练共享、平台公共模板市场或复杂审核流。

数据模型：

- 新增 `TrainingPlanTemplate`。
- `tenantId`：租户隔离。
- `coachId`：模板所有者。
- `courseId`：可选。为空表示通用模板；有值表示绑定到指定课程。
- `title`、`goal`、`content`、`coachNote`：复用训练计划内容结构。
- `status`：`ACTIVE` / `ARCHIVED`。
- `usageCount`：套用次数，用于教练端排序。

接口：

- `GET /coach/my/training-plans/templates`：教练查看自己的模板；传入 `courseId` 时返回通用模板和该课程模板。
- `POST /coach/my/training-plans/templates`：把当前内容存为模板。
- `POST /coach/my/training-plans/templates/:id/use`：套用模板，返回模板内容并增加使用次数；不直接保存课程训练计划。
- `DELETE /coach/my/training-plans/templates/:id`：归档模板。

权限与约束：

- 模板接口使用 `CoachAuthGuard`。
- 创建课程模板或套用课程模板时，仍校验当前教练是否可维护该课程。
- `templates` 静态路由必须放在 `:id` 动态训练计划路由之前，避免被误匹配为计划详情。
- 新增查询参数必须同步后端 DTO 白名单，避免小程序请求被全局校验拒绝。

小程序教练端：

- `pages/coach/training-plan-edit/index` 增加模板库区块。
- 教练可按当前课程刷新模板、选择模板、套用到表单。
- 教练可把当前标题、目标、内容和建议存为模板；只有后端保存成功后才提示成功。
- 套用模板只填充表单，是否覆盖课程训练计划仍由教练点击“保存计划”决定。

### 课表图片导出

- 在 `pages/user/course-list/index` 标题区增加“导出本周”按钮。
- 点击后拉取本周公开课程，使用小程序 canvas 绘制图片。
- 图片包含门店名、周范围、每日课程、时间、课程名、教练和场地。
- 生成后保存到相册；如果用户拒绝相册权限，则预览临时图片。

## 风险与验证

- Prisma schema 变更后必须使用普通 `npm run prisma:generate`，不能用 `--no-engine` 作为本地最终状态。
- 课表导出涉及 canvas，不同微信开发者工具版本表现可能不同，构建通过后还需真机复核。
- 训练计划权限必须优先验证越权场景：教练不能编辑自己不负责的课程，会员不能跨租户查看计划。
