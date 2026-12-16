# 排课模块二期开发技术文档

## 1. 文档目标

本文档用于指导当前项目排课模块的二期升级开发。目标不是推翻现有排课能力，而是在现有能力基础上补齐中台化、经营化、连锁化所必须的关键能力，形成稳定可扩展的排课协同体系。

本文档面向以下对象：

- 后端开发
- Web 商家后台开发
- 小程序用户端开发
- 小程序教练端开发
- 测试与联调人员
- 产品与实施人员

## 2. 当前能力基线

结合当前代码，系统已具备以下基础能力：

- 单次排课
- 批量固定排课
- 按单次 / 当前及后续 / 全系列修改排课
- 调课、停课、代课
- 教练可授课绑定
- 教练个人排班设置校验
- 门店营业时间校验
- 用户预约、取消预约
- 候补入队与自动递补
- 教练端查看课表、上下课
- 排课变更日志

当前主要短板不在“有没有排课”，而在以下方面：

- 排课结果缺少经营视角的数据组织
- 资源冲突只覆盖教练，未覆盖教室、门店、场地
- 固定排课缺少“系列 + 例外”模型
- 变更后的通知、确认、补偿链条不完整
- 教练端权限粒度不够细
- 用户端预约规则展示与后台规则存在脱节风险
- 连锁门店场景缺少排课策略支撑

## 3. 二期建设目标

二期目标定义为 5 个模块：

### 3.1 排课驾驶舱

- 提供门店日历视图、周视图、列表视图
- 提供按门店、课程、教练、教室、状态筛选
- 提供冲突高亮、候补高亮、满班高亮
- 提供排课变更影响范围预览

### 3.2 资源与冲突管理

- 新增教室 / 场地资源模型
- 新增跨资源冲突校验
- 支持同时间段教练冲突、教室冲突、门店营业冲突统一拦截

### 3.3 系列与例外管理

- 固定排课升级为系列规则驱动
- 支持单次例外、节假日停课、指定日期换教练、指定日期换教室
- 支持系列拆分，避免后续修改污染历史

### 3.4 排课变更协同

- 调课、停课、代课进入标准变更流程
- 识别受影响预约用户
- 自动生成通知任务和补偿建议
- 可配置“直接生效”或“待审核生效”

### 3.5 连锁门店适配

- 支持总部课模板下发
- 支持门店继承模板后二次调整
- 支持教练跨店排课
- 为跨店预约和跨店服务预留能力边界

## 4. 范围定义

### 4.1 本期纳入

- 排课驾驶舱
- 教室 / 场地资源建模
- 多资源冲突校验
- 系列规则与例外模型
- 变更影响分析
- 通知任务模型
- 教练端权限分级
- 连锁门店排课基础模型
- 自动化测试补全

### 4.2 本期不纳入

- 微信模板消息 / 订阅消息正式接入
- 智能推荐最优排课算法
- 自动动态调价
- 完整总部审批工作流
- 复杂 BI 大屏

## 5. 总体架构方案

二期继续沿用当前单体后端模块化架构，不引入独立微服务。核心思路是从“排课记录”升级为“排课规则 + 排课实例 + 变更事件 + 通知任务”四层结构。

建议拆分为以下后端模块：

- `course`
  负责课程与课程模板信息
- `schedule-policy`
  负责统一校验策略
- `schedule-resource`
  负责教室 / 场地等资源管理
- `schedule-series`
  负责系列规则、例外规则、系列拆分
- `schedule-change`
  负责调课、停课、代课、影响分析、日志
- `schedule-notification`
  负责通知任务生成与状态跟踪
- `booking`
  继续负责预约、候补、取消、递补

说明：

- 第一阶段可以不新建独立 Nest Module，先在现有 `course` 模块中落地 domain service。
- 第二阶段再按边界拆分模块，降低一次性改造风险。

## 6. 数据模型设计

以下模型为新增或扩展建议。

### 6.1 新增模型：排课资源表

`ScheduleResource`

- `id`
- `tenantId`
- `storeId`
- `name`
- `code`
- `type`
  可选值：`ROOM`、`AREA`、`EQUIPMENT`
- `capacity`
- `status`
- `remark`
- `createdAt`
- `updatedAt`

说明：

- 二期最低要求支持 `ROOM`。
- `storeId` 预留连锁多门店能力。

### 6.2 扩展模型：排课实例表

当前 `CourseSchedule` 增加以下字段：

- `storeId Int?`
- `resourceId Int?`
- `changeStatus String?`
  可选值：`NONE`、`PENDING_CONFIRM`、`PENDING_AUDIT`
- `sourceType String?`
  可选值：`MANUAL`、`SERIES_GENERATED`、`EXCEPTION_GENERATED`
- `seriesRuleId Int?`
- `exceptionRuleId Int?`

说明：

- `seriesId` 继续保留，兼容现有逻辑。
- `seriesRuleId` 用于指向新的规则表，不立即替换老字段。

### 6.3 新增模型：排课规则表

`ScheduleSeriesRule`

- `id`
- `tenantId`
- `storeId`
- `courseId`
- `coachId`
- `resourceId`
- `name`
- `startDate`
- `endDate`
- `weekdays`
- `startTime`
- `endTime`
- `location`
- `maxStudents`
- `status`
  可选值：`ACTIVE`、`PAUSED`、`ENDED`
- `createdBy`
- `createdRole`
- `createdAt`
- `updatedAt`

说明：

- 这是固定周期排课的规则源。
- 与当前 `schedule_series` 的区别是，二期强调规则本身，而不是仅作为批量生成结果记录。

### 6.4 新增模型：排课例外规则表

`ScheduleExceptionRule`

- `id`
- `tenantId`
- `seriesRuleId`
- `targetDate`
- `actionType`
  可选值：`CANCEL`、`RESCHEDULE`、`SUBSTITUTE`、`CHANGE_RESOURCE`
- `newCoachId`
- `newResourceId`
- `newStartTime`
- `newEndTime`
- `reason`
- `status`
- `createdBy`
- `createdRole`
- `createdAt`
- `updatedAt`

说明：

- 用于表达“某一节例外”。
- 不直接覆盖系列规则，避免历史追踪困难。

### 6.5 新增模型：排课通知任务表

`ScheduleNotificationTask`

- `id`
- `tenantId`
- `scheduleId`
- `changeLogId`
- `bookingId`
- `userId`
- `notificationType`
  可选值：`RESCHEDULE_NOTICE`、`SUSPEND_NOTICE`、`SUBSTITUTE_NOTICE`、`WAITLIST_PROMOTED`
- `channel`
  可选值：`IN_APP`、`WECHAT`
- `status`
  可选值：`PENDING`、`SUCCESS`、`FAILED`
- `payload`
- `sentAt`
- `errorMessage`
- `createdAt`

### 6.6 新增模型：门店表

如果当前租户仅用 `Tenant` 表示门店，二期建议补充 `Store` 概念。

`Store`

- `id`
- `tenantId`
- `name`
- `code`
- `phone`
- `address`
- `status`
- `businessHoursConfig`
- `createdAt`
- `updatedAt`

说明：

- 连锁品牌下，`tenant` 更适合作为品牌或商户主体。
- `store` 才是排课、资源、营业时间的真实承载对象。
- 如果当前系统暂时不做租户层级调整，可先将 `storeId` 固定为主店并预留表结构。

## 7. 校验体系改造

二期统一由 `schedule-policy` 提供校验入口，避免逻辑散落在 `course`、`coach`、`booking` 中。

### 7.1 校验顺序

建议统一校验顺序如下：

1. 时间合法性校验
2. 门店营业时间校验
3. 教练可排班时间校验
4. 教练可授课资格校验
5. 教练时间冲突校验
6. 教室 / 场地冲突校验
7. 同系列例外冲突校验
8. 审批策略校验

### 7.2 新增校验项

- 同门店同教室同时间不可重复排课
- 教练跨店同时间不可重复排课
- 被停用资源不可排课
- 被停用门店不可排课
- 系列规则修改时，目标日期存在例外规则时需提示
- 已有预约且影响人数大于阈值时，变更进入待确认状态

### 7.3 技术实现建议

- `SchedulePolicyService` 保持纯校验职责
- `ScheduleConflictService` 负责冲突查询
- `ScheduleImpactService` 负责受影响预约、候补、会员卡消耗影响分析

## 8. 核心流程设计

### 8.1 创建单次排课

1. 接收课程、教练、门店、教室、时间参数
2. 执行统一校验
3. 创建 `CourseSchedule`
4. 记录 `ScheduleChangeLog`
5. 返回实例详情

### 8.2 创建固定系列排课

1. 创建 `ScheduleSeriesRule`
2. 根据规则生成未来实例
3. 对每个候选日期执行校验
4. 成功生成实例，失败日期写入冲突列表
5. 返回成功数量、失败数量、冲突原因

### 8.3 系列新增例外

1. 指定系列和目标日期
2. 选择动作类型：停课 / 调课 / 代课 / 换教室
3. 执行校验
4. 创建 `ScheduleExceptionRule`
5. 更新对应 `CourseSchedule`
6. 生成变更日志和通知任务

### 8.4 调课 / 停课 / 代课

1. 选择作用范围：单次 / 当前及后续 / 整个系列
2. 计算受影响实例集合
3. 计算受影响预约、候补、会员卡、通知人数
4. 前端先展示预览
5. 用户确认后提交执行
6. 执行后生成变更日志和通知任务

### 8.5 候补递补

当前已有递补逻辑，二期只补齐以下能力：

- 递补后生成通知任务
- 递补保留时限
- 递补失败原因可追踪
- 候补顺位重排日志

## 9. 接口设计

以下为新增接口建议，保留现有接口兼容。

### 9.1 商家后台接口

#### 排课驾驶舱

- `GET /api/course/schedule/dashboard`
  返回统计卡片、冲突数、候补数、满班数

- `GET /api/course/schedule/timeline`
  按日 / 周返回时间轴视图数据

- `GET /api/course/schedule/conflicts`
  返回冲突排课列表

#### 资源管理

- `GET /api/schedule-resource`
- `POST /api/schedule-resource`
- `PUT /api/schedule-resource/:id`
- `DELETE /api/schedule-resource/:id`

#### 系列规则

- `GET /api/course/schedule-series-rule`
- `POST /api/course/schedule-series-rule`
- `PUT /api/course/schedule-series-rule/:id`
- `POST /api/course/schedule-series-rule/:id/pause`
- `POST /api/course/schedule-series-rule/:id/resume`

#### 例外规则

- `GET /api/course/schedule-series-rule/:id/exceptions`
- `POST /api/course/schedule-exception`
- `PUT /api/course/schedule-exception/:id`
- `DELETE /api/course/schedule-exception/:id`

#### 变更预览

- `POST /api/course/schedule/:id/change-preview`
  返回：
  - 影响实例数
  - 影响预约数
  - 影响候补数
  - 需要通知人数
  - 是否需要审批

### 9.2 教练端接口

- `GET /api/coach/my-schedule/dashboard`
- `GET /api/coach/my-schedule/resource-options`
- `POST /api/coach/my-schedule/change-request`

说明：

- 教练端默认不直接拥有全部变更权限。
- 是否直接生效由门店配置控制。

### 9.3 用户端接口

- `GET /api/course/public/schedule-impact/:id`
  用于展示课程变更说明

- `GET /api/booking/my-notices`
  查询预约相关变更通知

## 10. Web 商家后台改造方案

文件方向参考：

- `apps/web-owner/src/views/course/index.vue`
- `apps/web-owner/src/api/index.ts`

### 10.1 页面结构建议

新增 4 个区域：

- 排课驾驶舱首页
- 课表日历页
- 系列规则管理页
- 资源管理页

### 10.2 关键交互

- 创建固定系列时先选门店、教室、教练、课程
- 提交前调用预校验接口
- 调课 / 停课 / 代课先弹出影响预览
- 对已有预约课程做高风险变更时显示红色警告
- 系列规则页可查看例外日期列表

### 10.3 视图模式

- 日视图
- 周视图
- 列表视图
- 冲突视图

## 11. 小程序教练端改造方案

文件方向参考：

- `apps/mini-program/src/pages/coach/schedule/index.vue`
- `apps/mini-program/src/pages/coach/workbench/index.vue`

### 11.1 教练端新增能力

- 我的课表按“今日 / 本周 / 待处理”切换
- 查看自己待确认调课
- 对自己课程发起调课申请
- 对自己课程发起代课申请
- 查看课程所在教室 / 场地
- 查看受影响学员数量

### 11.2 教练端权限模型

建议配置 3 档：

- `DIRECT`
  教练直接排课、直接调课
- `REQUEST`
  教练可申请，店长审核后生效
- `READONLY`
  教练仅查看，不可变更

## 12. 小程序用户端改造方案

文件方向参考：

- `apps/mini-program/src/pages/user/booking/index.vue`
- `apps/mini-program/src/pages/user/booking-detail/index.vue`
- `apps/mini-program/src/pages/user/my-bookings/index.vue`

### 12.1 用户端新增体验点

- 预约详情显示是否为系列课
- 课程被调课时明确展示原时间和新时间
- 候补显示当前顺位和递补状态
- 递补成功后显示确认倒计时
- 取消规则文案完全使用后端配置结果

### 12.2 必修修复项

- 禁止页面保留写死的取消政策文案
- 所有预约规则展示统一使用配置化文案生成器
- 调课、停课、代课后的通知在“我的预约”中可见

## 13. 连锁门店排课策略

这是二期必须预留的能力，不要求一次做全。

### 13.1 建议策略

- 总部维护课程模板
- 门店维护上架状态、教练、教室、营业时间
- 系列规则以门店为落点创建
- 教练支持绑定多个门店
- 教练跨店排课时执行跨店冲突校验

### 13.2 数据边界

- 品牌级数据：课程模板、品牌教练档案、总部规则
- 门店级数据：营业时间、场地资源、排课实例、预约记录

## 14. 兼容性与迁移策略

### 14.1 兼容原则

- 现有接口不直接删除
- 现有 `schedule_series` 数据继续可用
- 二期先新增规则表，不直接强制迁移旧流程

### 14.2 迁移步骤

1. 新增表结构
2. 老排课逻辑继续运行
3. 新版固定排课走 `ScheduleSeriesRule`
4. 提供数据迁移脚本，将历史系列数据回填到新规则表
5. 双轨运行一段时间后再收口

## 15. 自动化测试方案

### 15.1 后端单元测试

补充以下测试：

- 教练与教室双冲突校验
- 系列规则生成实例
- 例外规则对指定日期生效
- 调课影响分析返回正确人数
- 候补递补后通知任务生成
- 教练权限模式拦截

### 15.2 后端集成测试

- 商家创建系列规则并生成实例
- 商家对当前及后续课程调课
- 课程已有预约时停课生成通知任务
- 教练发起申请后变更进入待审核

### 15.3 前端测试

Web 商家后台：

- 日历切换与筛选
- 创建系列规则
- 调课预览
- 冲突提示

小程序教练端：

- 今日课表显示
- 申请调课
- 查看待处理变更

小程序用户端：

- 候补顺位展示
- 预约规则文案展示
- 课程变更通知展示

### 15.4 测试命令

继续纳入现有根命令：

- `npm run test:all`

建议新增：

- `apps/backend`: `npm run test:schedule`
- `apps/web-owner`: `npm run test:schedule-ui`
- `apps/mini-program`: `npm run test:schedule-pages`

## 16. 分阶段实施建议

### Phase 2A：中台底座

- 资源表
- 规则表
- 例外表
- 通知任务表
- 冲突校验扩展

### Phase 2B：商家后台

- 驾驶舱
- 日历视图
- 资源管理
- 系列规则管理
- 变更影响预览

### Phase 2C：教练与用户协同

- 教练权限分级
- 教练调课申请
- 用户侧变更通知
- 候补体验增强

### Phase 2D：连锁适配

- 门店模型
- 跨店教练
- 总部模板
- 跨店冲突校验

## 17. 验收标准

### 17.1 业务验收

- 商家可以按教室 / 教练 / 门店稳定排课
- 固定系列课支持指定日期例外处理
- 调课 / 停课 / 代课前可看到影响范围
- 变更后受影响用户自动收到通知任务
- 教练权限按配置生效
- 候补递补链路完整
- 连锁场景下跨店冲突可识别

### 17.2 技术验收

- 新增表结构与现有逻辑兼容
- 现有排课与预约链路不回归
- 自动化测试全部通过
- 前后端联调可覆盖核心主流程

## 18. 风险与注意事项

- 当前项目存在较多历史编码与页面文案问题，二期开工前需同步清理关键页面写死文案
- 日期处理必须统一本地时区策略，禁止直接依赖 `toISOString().split('T')[0]`
- 历史数据迁移必须可回滚
- 连锁门店能力不要直接修改租户语义，建议先通过 `storeId` 逐步演进

## 19. 推荐落地顺序

建议按以下顺序开发：

1. 扩展数据模型与 Prisma schema
2. 扩展后端校验服务与冲突服务
3. 补充系列规则、例外规则、影响分析接口
4. 改造 Web 商家后台
5. 改造教练端
6. 改造用户端
7. 补全自动化测试
8. 联调和真实业务回归

## 20. 对当前项目的直接落地建议

如果下一步立即开始开发，建议从以下 3 个子任务切入：

- 子任务 1：新增教室资源模型与资源冲突校验
- 子任务 2：新增排课变更预览接口与后台弹窗
- 子任务 3：清理用户端预约规则写死文案，统一使用后端规则配置

原因：

- 这 3 项对当前系统侵入相对可控
- 能最快提升商家日常排课体验
- 能直接降低排课错误和用户投诉风险
