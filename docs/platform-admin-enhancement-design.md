# 超级管理员端增强开发设计

## 背景

当前超级管理员端的平台能力偏弱：

- 用户管理以全局用户表为主，教练、商户老板和会员混排，无法从店铺视角运营。
- 平台缺少“数字资产”视角，无法集中查看各店铺沉淀的训练计划等内容资产。
- 店铺功能控制粒度不足，除商城外，课表导出、训练计划、热门活动等功能缺少平台开关。
- 商家后台上传图片后缺少统一平台审核和自动内容安全能力。

## 产品目标

- 平台端以“店铺”为核心组织业务数据。
- 用户管理主视图改为店铺列表，店铺详情内区分教练和学员。
- 新增数字资产管理，首版聚合所有店铺训练计划。
- 平台可控制店铺功能开关，未开启功能不展示入口且后端不可访问。
- 商家上传图片纳入平台审核；审核入口先复用并升级“主题审核”栏目。
- 自动审核遵循微信小程序内容安全要求，作为机器初筛，不放大自动通过范围。

## 范围拆分

### P0：平台可见与可控

P0 先完成平台端核心管理能力，不一次性改完所有上传入口：

- 店铺功能开关字段和接口。
- 平台用户管理按店铺分组。
- 数字资产管理展示训练计划。
- 后端关键功能读取接口接入开关校验。

### P1：素材审核闭环

P1 再处理上传图片审核和自动审核：

- 主题审核扩展为素材审核。
- 商家图片字段从“直接生效”改为“待审核 -> 通过后生效”。
- 自动审核接入微信内容安全接口。
- 审核结果和操作写审计日志。

## 后端设计

### 店铺功能开关

沿用 `Tenant.mallEnabled` 作为商城开关，新增以下店铺级开关：

- `scheduleExportEnabled`：课表导出开关。
- `trainingPlanEnabled`：训练计划开关。
- `activityEnabled`：热门活动开关。

接口：

- `GET /platform/tenant`：列表返回功能开关。
- `GET /platform/tenant/:id`：详情返回功能开关。
- `PUT /platform/tenant/:id/features`：平台更新功能开关。
- `GET /tenant/public/:id` 和 `GET /tenant/public/list`：公开返回功能开关，供小程序和商家端决定入口展示。

后端拦截策略：

- 商城：沿用 `mallEnabled`，公开商城配置和商品读取继续校验。
- 课表导出：公开课表接口继续用于预约；导出动作复用同接口但必须传 `forExport=1` 或 `export=1`，后端按 `scheduleExportEnabled` 拦截。
- 训练计划：`/training-plans/my` 和 `/coach/my/training-plans` 校验 `trainingPlanEnabled`。
- 热门活动：公开活动列表和报名接口校验 `activityEnabled`。

### 用户按店铺分组

新增平台接口：

- `GET /platform/user/tenants`：返回店铺列表及用户统计。
- `GET /platform/user/tenants/:tenantId/coaches`：返回该店铺教练。
- `GET /platform/user/tenants/:tenantId/members`：返回该店铺学员/会员。

统计口径：

- 教练：`Coach.tenantId = tenantId` 且关联用户角色为 `COACH`。
- 学员：`TenantUser.tenantId = tenantId` 且 `role = USER`。
- 商户老板：仍保留在商户详情或后续“店铺人员”中，不混入教练/学员主 tab。

### 数字资产管理

首版资产类型：训练计划。

新增平台接口：

- `GET /platform/digital-assets/training-plans`

筛选：

- `tenantId`
- `coachId`
- `courseId`
- `status`
- `keyword`
- `page/pageSize`

返回字段：

- 店铺：`tenantId`、店铺名。
- 课程：`courseId`、课程名。
- 教练：`coachId`、教练名。
- 训练计划：标题、目标、内容摘要、状态、更新时间。

### 图片审核与自动审核

现有 `ThemeAudit` 可作为基础，但需要扩展语义：

- `changeType` 扩展为 `THEME_CONFIG`、`LOGO_IMAGE`、`BANNER_IMAGE`、`LIST_IMAGE`、`COURSE_IMAGE`、`ACTIVITY_IMAGE`、`PRODUCT_IMAGE` 等。
- `afterData` 存待审核业务字段和图片路径。
- 增加自动审核结果字段时，可记录 `autoAuditStatus`、`autoAuditProvider`、`autoAuditResult`、`riskLabels`。

自动审核策略：

- 文本：调用微信内容安全文本检测能力，如 `msgSecCheck`。
- 图片/媒体：调用微信内容安全媒体检测能力，如 `mediaCheckAsync`。
- 自动通过仅限微信返回明确通过且业务字段完整的场景。
- 命中疑似、命中违规、接口失败、超时、回调未返回都进入人工审核。
- 自动审核不能把平台责任转嫁给接口，平台端仍保留人工复核入口。

官方依据：

- 微信小程序内容安全接口文档：`https://developers.weixin.qq.com/miniprogram/dev/OpenApiDoc/sec-center/sec-check/msgSecCheck.html`
- 微信小程序图片/媒体内容安全接口文档：`https://developers.weixin.qq.com/miniprogram/dev/OpenApiDoc/sec-center/sec-check/mediaCheckAsync.html`

## 前端设计

### 用户管理

原 `用户管理` 页面调整为两级结构：

- 一级：店铺列表，展示店铺名、状态、老板手机号、教练数、学员数、最近活跃。
- 二级：进入店铺用户页，顶部展示店铺信息，tab 分为 `教练` 和 `学员`。

### 数字资产管理

新增菜单 `数字资产管理`。

首版页面：

- 顶部筛选：店铺、关键词、状态。
- 表格列：店铺、课程、教练、计划标题、目标摘要、状态、更新时间。
- 操作：查看详情。

### 商户管理

商户列表和详情增加功能开关：

- 商城
- 导出课表
- 训练计划
- 热门活动

开关变更需要二次确认，并记录审计日志。

### 主题审核

栏目名称可暂时保留“主题审核”，页面内部增加审核类型筛选和素材预览。后续如果审核类型扩展较多，再改名为“内容审核”或“素材审核”。

已落地首版：

- `ThemeAudit` 增加 `auditType`、`materialUrl`、`autoAuditStatus`、`autoAuditResult`、`riskTags`，用于把主题配置和图片素材放在同一审核队列。
- 商家端主题装修保存不再直接落库为公开配置，而是先生成审核记录；自动审核明确通过时自动应用，进入人工审核时保留原公开配置。
- 自动审核封装在 `WechatSecurityService`：文本走 `msgSecCheck`，媒体走 `mediaCheckAsync`；生产环境缺少微信凭证、接口失败、本地非公网素材、疑似或风险结果均不自动通过。
- 平台端主题审核页显示审核类型、自动审核状态、风险标签、素材地址和自动审核原始结果，人工通过后再应用主题配置。

未落地边界：

- 课程图、活动图、商品图、训练档案图仍需在各自业务保存接口中接入“先审核、通过后应用”的字段级闭环；不能只在上传接口生成记录，否则业务保存仍可能绕过审核。
- 店铺级自动审核模式开关尚未落地，当前策略是低风险自动通过、其余进入人工审核。

## 小程序与商家端联动

隐藏策略：

- 未开启商城：不显示商城入口。
- 未开启训练计划：不显示用户端训练计划入口，教练端课程详情不显示课程训练计划区块。
- 未开启热门活动：不显示热门活动入口。
- 未开启导出课表：课程列表不显示“导出本周”按钮。
- 商家端菜单按店铺功能开关过滤：未开启商城不显示商城/订单入口，未开启热门活动不显示活动入口。

接口策略：

- 隐藏入口不是权限边界，后端必须拒绝关闭功能的接口访问。

## 风险与取舍

- 图片审核会影响商家配置实时生效体验，因此 P1 需要明确“提交后等待审核”的 UI 状态。
- 微信自动审核接口依赖真实小程序凭证，本地环境可先实现抽象层和失败进入人工审核，真机/真实凭证阶段再验证自动审核。
- 训练计划已经是课程级资产，数字资产管理不能按学员维度展示。
- 功能开关如果只做前端隐藏会被绕过，因此后端开关校验是 P0 必做项。

## 验证计划

- `apps/backend`: `npx prisma validate`
- `apps/backend`: `npm run build`
- `apps/backend`: `npm run prisma:push`
- `apps/web-platform`: `npm run build`
- `apps/web-owner`: 涉及商家后台审核提交时运行 `npm run build`
- `apps/mini-program`: 涉及入口隐藏时运行 `npm run build:mp-weixin:dev-login`
- `git diff --check`
