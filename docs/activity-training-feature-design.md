# 热门活动与训练档案功能开发文档

## 目标

本功能把用户端首页两个入口升级为更适合商用运营的功能：

- “精品课程”升级为“热门活动”，用于商家发布活动、配置活动图片、描述和报名门槛。
- “预约课程”升级为“我的档案”，用于记录用户每一次训练，支持会员文字笔记和教练/会员图片上传。

功能涉及后端、用户端小程序、教练端小程序、老板端后台。新页面视觉实现需等待用户提供参考图后再开始。

## 现状

- 用户端首页入口在 `apps/mini-program/src/pages/user/home/index.vue`。
- 训练记录已有基础页 `apps/mini-program/src/pages/user/training-record/index.vue`，目前更接近“完成预约历史列表”，不具备图片、笔记和教练上传能力。
- 教练端已有“我的学员”入口与页面 `apps/mini-program/src/pages/coach/students/index.vue`，可以作为升级入口。
- 后端已有预约、课程、教练、上传模块，可复用核销、课程完成、图片私有签名等能力。
- 后端尚无独立活动模型，也没有训练档案/训练图片/训练笔记持久化模型。

## 领域模型设计

### Activity

用途：商家配置热门活动，用户端公开展示和报名。

建议字段：
- `id`
- `tenantId`
- `title`
- `coverImage`
- `description`
- `startTime`
- `endTime`
- `registrationStartTime`
- `registrationEndTime`
- `thresholdType`
- `thresholdConfigJson`
- `sortOrder`
- `status`
- `createdAt`
- `updatedAt`

门槛类型建议：
- `NONE`：无门槛。
- `ACTIVE_MEMBER_CARD`：需要有效会员卡。
- `CARD_TEMPLATE`：需要指定会员卡模板。
- `TRAINING_COUNT`：需要完成训练次数达到阈值。

### ActivityRegistration

用途：记录用户活动报名状态。

建议字段：
- `id`
- `tenantId`
- `activityId`
- `userId`
- `status`
- `registeredAt`
- `cancelledAt`
- `createdAt`
- `updatedAt`

约束建议：
- 同一活动同一用户只允许一个有效报名记录。
- 活动下架、未开始报名、已结束报名、门槛不满足时拒绝报名。

### TrainingRecord

用途：记录用户一次训练的结构化档案。

建议字段：
- `id`
- `tenantId`
- `userId`
- `coachId`
- `bookingId`
- `scheduleId`
- `courseId`
- `courseName`
- `trainedAt`
- `location`
- `memberNote`
- `coachNote`
- `status`
- `createdAt`
- `updatedAt`

生成策略：
- 核销成功时创建或更新训练记录。
- 课程完成时补齐完成状态。
- 对历史已完成预约可在读取层兜底，后续再做迁移脚本。

### TrainingRecordImage

用途：保存会员和教练上传的训练图片。

建议字段：
- `id`
- `tenantId`
- `recordId`
- `uploadedBy`
- `uploaderRole`
- `imageUrl`
- `sortOrder`
- `createdAt`

权限建议：
- 会员只能管理自己上传到自己训练记录的图片。
- 教练只能给自己授课或授权学员的训练记录上传图片。
- 老板端默认只读；是否允许删除需用户确认。

## 后端接口设计

### 活动接口

老板端：
- `GET /activities`
- `POST /activities`
- `GET /activities/:id`
- `PUT /activities/:id`
- `PUT /activities/:id/status`

用户端：
- `GET /activities/public`
- `GET /activities/public/:id`
- `POST /activities/:id/register`
- `POST /activities/:id/cancel`

实现要求：
- 所有后台接口必须走老板端权限。
- 用户端公开接口必须按 `tenantId` 隔离。
- 活动图片继续使用现有上传路径和响应签名策略。

### 训练档案接口

会员端：
- `GET /training-records/my`
- `GET /training-records/my/:id`
- `PUT /training-records/my/:id/note`
- `POST /training-records/my/:id/images`
- `DELETE /training-records/my/:id/images/:imageId`

教练端：
- `GET /coach/my/training-records`
- `GET /coach/my/training-records/:id`
- `POST /coach/my/training-records/:id/images`
- `DELETE /coach/my/training-records/:id/images/:imageId`

老板端候选：
- `GET /training-records`
- `GET /training-records/:id`

实现要求：
- 图片字段不直接暴露私有 `/uploads`，响应层复用签名 URL。
- 会员笔记和教练备注分开字段，避免互相覆盖。
- 上传图片只保存原始路径，不保存签名 URL。

## 前端开发边界

### 可先做

- 首页入口文案轻量替换。
- API service 类型封装。
- 已有训练记录页接新接口的最小数据适配。

### 必须暂停等待参考图

- 热门活动列表页视觉实现。
- 活动详情页视觉实现。
- 训练记录详情页视觉实现。
- 教练端学员训练详情/上传图片页面实现。
- 老板端活动管理新页面实现。

## 权限与安全

- 活动报名必须校验租户、活动状态、报名时间和报名门槛。
- 训练档案必须按用户、教练、租户严格隔离。
- 会员不能编辑教练备注。
- 教练不能编辑会员文字笔记。
- 图片上传走现有上传守卫和签名访问，不新增公开裸链。
- 后台活动图片和训练图片都不应把签名 URL 写入数据库。

## 验证策略

后端优先：
- 活动门槛校验单测。
- 活动报名重复提交单测。
- 训练记录生成幂等单测。
- 会员/教练训练记录权限单测。
- 图片上传路径保存和响应签名单测。

构建验证：
- `apps/backend`: `npm run build`
- `apps/mini-program`: `npm run build:mp-weixin:dev-login`
- `apps/web-owner`: `npm run build`
- `git diff --check`

## 开发顺序

1. 新增后端数据模型和 Prisma 迁移/同步。
2. 新增活动后端模块和测试。
3. 新增训练档案后端模块和测试。
4. 接入核销/课程完成生成训练记录。
5. 增加小程序 service 类型封装。
6. 到活动列表、活动详情、训练详情、教练上传页面、后台活动管理页面时暂停，等待参考图。

## 待用户确认

- 活动报名是否需要人数上限。
- 活动是否需要报名审核。
- 报名门槛是否只按会员卡/训练次数，还是还要支持积分、等级、指定用户。
- 训练档案是否允许老板端编辑或删除图片/笔记。
- 教练上传图片是否需要会员可见开关。
- 训练记录是否只在核销后生成，还是预约完成但未核销也生成。
