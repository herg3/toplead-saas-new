# 商城功能实施方案

## 1. 背景与目标

在现有项目基础上新增商城能力，满足以下业务目标：

- P端可按商户开启或关闭商城功能。
- B端可维护商品、库存、订单、积分规则、兑换奖励和商城设置。
- 小程序端可浏览商品、加入购物车、提交订单、模拟支付、查询物流和使用积分兑换奖励。
- 奖励支持商品、优惠券和自定义权益。
- 支付一期先走模拟闭环，后续再接正式微信支付链路。

本方案基于现有多租户、积分和优惠券能力设计，重点复用：

- `Tenant` 多租户隔离
- `PointRecord` 积分流水
- `CouponRule` / `Coupon` 发券能力
- 现有 P 端商户管理
- 现有 B 端 owner 角色和小程序用户登录体系

相关现有文件：

- `apps/backend/prisma/schema.prisma`
- `apps/backend/src/modules/coupon/coupon.service.ts`
- `apps/backend/src/modules/platform/tenant.service.ts`
- `apps/backend/src/modules/platform/dto/index.ts`
- `apps/web-owner/src/router/index.ts`
- `apps/web-platform/src/views/tenant/index.vue`
- `apps/mini-program/src/pages/user/my-coupons/index.vue`

## 2. 需求范围

### 2.1 一期范围

- 商城开关
- 商品分类
- 商品/SPU/SKU 管理
- 库存与上下架
- 购物车
- 收货地址
- 商品订单
- 模拟支付
- 快递发货
- 物流信息展示
- 消费赠积分
- 积分兑换商品
- 积分兑换优惠券
- 积分兑换自定义权益
- 人工履约型奖励处理

### 2.2 暂不纳入一期

- 微信正式支付
- 混合支付
- 运费模板
- 多仓库
- 秒杀、拼团、满减等复杂营销
- 完整逆向售后流程
- 第三方物流轨迹自动订阅

## 3. 角色与权限

### 3.1 P端

- 平台管理员可在商户维度维护 `mallEnabled`
- 平台管理员可查看商户商城功能状态

### 3.2 B端

- OWNER 可管理商城配置、商品、订单、奖励和履约
- 关闭商城后，商城菜单隐藏或禁用
- 历史订单与履约数据仍保留可查

### 3.3 小程序端

- 用户可浏览商品、购买商品、管理地址、查询订单
- 用户可查看积分余额、兑换奖励、查看兑换记录

## 4. 核心业务规则

### 4.1 商城开关

- 商户 `mallEnabled = false` 时：
- B端不允许新建、上架商品
- 小程序不展示商城入口
- 小程序访问商城接口返回能力关闭提示
- 已存在订单仍允许履约、发货和查询

### 4.2 商品下单

1. 用户进入商城浏览商品。
2. 用户选择 SKU、数量并加入购物车。
3. 结算页选择收货地址并预览订单。
4. 系统校验商品状态、价格、库存。
5. 创建 `MallOrder` 和 `MallOrderItem`。
6. 调用模拟支付接口，订单从 `PENDING_PAYMENT` 变更为 `PAID`。
7. 商户发货后进入 `SHIPPED`。
8. 用户确认收货或系统自动确认后进入 `COMPLETED`。
9. 订单完成时发放积分。

### 4.3 积分赠送

- 积分继续写入 `PointRecord`
- 新增类型建议：
- `mall_purchase`
- `mall_exchange`
- `mall_refund_revert`
- 赠送时机建议为 `订单完成`
- 若后续业务希望“支付成功即赠送”，可以作为配置项扩展

### 4.4 积分兑换

1. 用户在积分商城选择奖励。
2. 系统校验奖励状态、有效期、库存、限兑次数、积分余额。
3. 事务内扣减积分并写负向 `PointRecord`。
4. 创建 `PointExchangeOrder`。
5. 根据奖励类型执行自动发放或进入人工履约。
6. 完成后写 `RewardGrantRecord`。

### 4.5 自定义权益

自定义权益不做任意脚本执行，采用标准权益类型和参数 JSON：

- `COUPON`
- `MEMBER_CARD_DAYS`
- `MEMBER_CARD_TIMES`
- `COURSE_PACKAGE`
- `MANUAL_BENEFIT`

其中：

- `COUPON` 自动发券
- `MEMBER_CARD_DAYS` 自动延长会员天数
- `MEMBER_CARD_TIMES` 自动增加会员次数
- `COURSE_PACKAGE` 预留二期扩展
- `MANUAL_BENEFIT` 进入待履约列表，由商户后台人工处理

## 5. 数据模型设计

以下为推荐模型，字段命名可以在实现时根据 Prisma 习惯微调。

### 5.1 租户能力与商城设置

#### Tenant

- 新增 `mallEnabled Boolean @default(false)`

#### MallConfig

- `id`
- `tenantId`
- `enabled`
- `supportExpress`
- `orderNotice`
- `afterSalePolicy`
- `autoConfirmDays`
- `createdAt`
- `updatedAt`

### 5.2 商品

#### ProductCategory

- `id`
- `tenantId`
- `name`
- `sortOrder`
- `status`
- `createdAt`
- `updatedAt`

#### Product

- `id`
- `tenantId`
- `categoryId`
- `name`
- `type`
- `cover`
- `imagesJson`
- `detail`
- `status`
- `sortOrder`
- `createdAt`
- `updatedAt`

#### ProductSku

- `id`
- `tenantId`
- `productId`
- `skuCode`
- `specJson`
- `price`
- `marketPrice`
- `stock`
- `sales`
- `weight`
- `status`
- `createdAt`
- `updatedAt`

### 5.3 购物车与地址

#### CartItem

- `id`
- `tenantId`
- `userId`
- `productId`
- `skuId`
- `quantity`
- `selected`
- `createdAt`
- `updatedAt`

#### UserAddress

- `id`
- `tenantId`
- `userId`
- `receiverName`
- `phone`
- `province`
- `city`
- `district`
- `detail`
- `postalCode`
- `isDefault`
- `createdAt`
- `updatedAt`

### 5.4 商品订单与发货

#### MallOrder

- `id`
- `tenantId`
- `userId`
- `orderNo`
- `status`
- `totalAmount`
- `freightAmount`
- `discountAmount`
- `payAmount`
- `paymentMethod`
- `paymentNo`
- `addressSnapshotJson`
- `remark`
- `pointReward`
- `paidAt`
- `closedAt`
- `completedAt`
- `createdAt`
- `updatedAt`

#### MallOrderItem

- `id`
- `tenantId`
- `orderId`
- `productId`
- `skuId`
- `productName`
- `skuName`
- `cover`
- `price`
- `quantity`
- `totalAmount`
- `createdAt`

#### MallShipment

- `id`
- `tenantId`
- `orderId`
- `company`
- `trackingNo`
- `status`
- `shippedAt`
- `deliveredAt`
- `createdAt`
- `updatedAt`

### 5.5 积分规则与兑换

#### PointEarnRule

- `id`
- `tenantId`
- `ruleType`
- `valueType`
- `value`
- `maxPerOrder`
- `isEnabled`
- `createdAt`
- `updatedAt`

建议一期支持：

- `ruleType = ORDER_COMPLETE`
- `valueType = FIXED | PERCENT`

#### PointReward

- `id`
- `tenantId`
- `rewardType`
- `name`
- `cover`
- `description`
- `pointsCost`
- `stock`
- `limitPerUser`
- `status`
- `fulfillMode`
- `rewardRefId`
- `rewardConfigJson`
- `validFrom`
- `validTo`
- `createdAt`
- `updatedAt`

#### PointExchangeOrder

- `id`
- `tenantId`
- `userId`
- `exchangeNo`
- `rewardId`
- `rewardType`
- `pointsCost`
- `status`
- `fulfillMode`
- `shippingAddressSnapshotJson`
- `remark`
- `fulfilledAt`
- `closedAt`
- `createdAt`
- `updatedAt`

#### RewardGrantRecord

- `id`
- `tenantId`
- `userId`
- `exchangeOrderId`
- `rewardType`
- `rewardRefId`
- `payloadJson`
- `status`
- `createdAt`
- `updatedAt`

### 5.6 枚举建议

- `MallOrderStatus`
- `PENDING_PAYMENT`
- `PAID`
- `TO_SHIP`
- `SHIPPED`
- `COMPLETED`
- `CLOSED`
- `REFUNDING`
- `REFUNDED`

- `ShipmentStatus`
- `TO_SHIP`
- `SHIPPED`
- `DELIVERED`

- `RewardType`
- `PRODUCT`
- `COUPON`
- `MEMBER_CARD_DAYS`
- `MEMBER_CARD_TIMES`
- `COURSE_PACKAGE`
- `MANUAL_BENEFIT`

- `RewardFulfillMode`
- `AUTO_GRANT`
- `MANUAL_FULFILL`

- `ExchangeStatus`
- `PENDING`
- `FULFILLED`
- `CLOSED`
- `CANCELED`

## 6. 后端模块拆分

推荐新增以下模块：

- `apps/backend/src/modules/mall`
- `apps/backend/src/modules/mall-order`
- `apps/backend/src/modules/mall-cart`
- `apps/backend/src/modules/mall-reward`

建议拆分职责如下：

### 6.1 mall

- 商品分类管理
- 商品/SPU/SKU 管理
- 商城设置
- C端商品查询

### 6.2 mall-cart

- 购物车查询
- 加购
- 更新数量
- 删除购物车项
- 批量勾选

### 6.3 mall-order

- 订单预览
- 提交订单
- 模拟支付
- 订单列表
- 订单详情
- 发货
- 收货
- 自动完成

### 6.4 mall-reward

- 积分规则管理
- 奖励管理
- 兑换接口
- 自动发放
- 人工履约
- 兑换记录

## 7. API 设计

### 7.1 P端

- `GET /platform/tenant`
- `GET /platform/tenant/:id`
- `PUT /platform/tenant/:id`
  - 支持更新 `mallEnabled`

对应改造：

- `apps/backend/src/modules/platform/dto/index.ts`
- `apps/backend/src/modules/platform/tenant.service.ts`
- `apps/web-platform/src/api/index.ts`
- `apps/web-platform/src/types/index.ts`
- `apps/web-platform/src/views/tenant/index.vue`

### 7.2 B端接口

#### 商城设置

- `GET /mall/settings`
- `POST /mall/settings`
- `PUT /mall/settings`

#### 商品分类

- `GET /mall/category`
- `POST /mall/category`
- `PUT /mall/category/:id`
- `DELETE /mall/category/:id`

#### 商品

- `GET /mall/product`
- `GET /mall/product/:id`
- `POST /mall/product`
- `PUT /mall/product/:id`
- `PUT /mall/product/:id/status`
- `DELETE /mall/product/:id`

#### 商城订单

- `GET /mall/orders`
- `GET /mall/orders/:id`
- `POST /mall/orders/:id/ship`
- `POST /mall/orders/:id/close`

#### 积分规则

- `GET /mall/point-rules`
- `POST /mall/point-rules`
- `PUT /mall/point-rules/:id`
- `DELETE /mall/point-rules/:id`

#### 奖励管理

- `GET /mall/rewards`
- `GET /mall/rewards/:id`
- `POST /mall/rewards`
- `PUT /mall/rewards/:id`
- `PUT /mall/rewards/:id/status`
- `DELETE /mall/rewards/:id`

#### 履约

- `GET /mall/exchange-orders`
- `GET /mall/exchange-orders/:id`
- `POST /mall/exchange-orders/:id/fulfill`

### 7.3 小程序端接口

#### 商品与商城

- `GET /mall/home`
- `GET /mall/products`
- `GET /mall/products/:id`

#### 购物车

- `GET /mall/cart`
- `POST /mall/cart`
- `PUT /mall/cart/:id`
- `DELETE /mall/cart/:id`

#### 地址

- `GET /mall/my/addresses`
- `POST /mall/my/addresses`
- `PUT /mall/my/addresses/:id`
- `DELETE /mall/my/addresses/:id`

#### 订单

- `POST /mall/orders/preview`
- `POST /mall/orders`
- `POST /mall/orders/:id/mock-pay`
- `GET /mall/my/orders`
- `GET /mall/my/orders/:id`
- `POST /mall/my/orders/:id/confirm`

#### 奖励兑换

- `GET /mall/rewards`
- `POST /mall/rewards/:id/exchange`
- `GET /mall/my/exchanges`
- `GET /mall/my/exchanges/:id`

## 8. 页面设计

### 8.1 P端页面

现有页面改造：

- `apps/web-platform/src/views/tenant/index.vue`

建议新增能力：

- 商户列表新增商城开关列
- 商户编辑弹窗新增商城开关
- 商户筛选可按商城启用状态过滤

### 8.2 B端页面

建议新增路由：

- `/mall/dashboard`
- `/mall/category`
- `/mall/product`
- `/mall/product/edit`
- `/mall/order`
- `/mall/order/detail`
- `/mall/reward`
- `/mall/reward/edit`
- `/mall/settings`

建议新增目录：

- `apps/web-owner/src/views/mall/dashboard.vue`
- `apps/web-owner/src/views/mall/category.vue`
- `apps/web-owner/src/views/mall/product.vue`
- `apps/web-owner/src/views/mall/product-edit.vue`
- `apps/web-owner/src/views/mall/order.vue`
- `apps/web-owner/src/views/mall/order-detail.vue`
- `apps/web-owner/src/views/mall/reward.vue`
- `apps/web-owner/src/views/mall/reward-edit.vue`
- `apps/web-owner/src/views/mall/settings.vue`

建议新增 API 分组：

- `mallCategoryApi`
- `mallProductApi`
- `mallOrderApi`
- `mallRewardApi`
- `mallSettingsApi`

位置：

- `apps/web-owner/src/api/index.ts`
- `apps/web-owner/src/router/index.ts`

### 8.3 小程序页面

建议新增页面：

- `pages/mall/index`
- `pages/mall/list/index`
- `pages/mall/detail/index`
- `pages/mall/cart/index`
- `pages/mall/checkout/index`
- `pages/mall/orders/index`
- `pages/mall/order-detail/index`
- `pages/mall/address/index`
- `pages/mall/address-edit/index`
- `pages/mall/rewards/index`
- `pages/mall/exchange-records/index`

建议改造页面：

- `apps/mini-program/src/pages/user/profile/index.vue`
- `apps/mini-program/src/pages/user/my-coupons/index.vue`
- `apps/mini-program/src/pages.json`

## 9. 状态机设计

### 9.1 商品订单状态

- `PENDING_PAYMENT`
- `PAID`
- `TO_SHIP`
- `SHIPPED`
- `COMPLETED`
- `CLOSED`
- `REFUNDING`
- `REFUNDED`

推荐流转：

- 创建订单后为 `PENDING_PAYMENT`
- 模拟支付成功后为 `PAID`
- 自动置为 `TO_SHIP`
- 商户发货后为 `SHIPPED`
- 用户确认收货或超时自动完成后为 `COMPLETED`
- 未支付关闭后为 `CLOSED`

### 9.2 兑换订单状态

- `PENDING`
- `FULFILLED`
- `CLOSED`
- `CANCELED`

推荐流转：

- 成功扣减积分后创建为 `PENDING`
- 自动发放成功或人工履约完成后为 `FULFILLED`
- 运营取消或异常关闭为 `CLOSED`

## 10. 支付方案

一期支付方案：

- 仅提供模拟支付接口
- 只允许开发和测试环境使用
- 模拟支付成功后，调用统一支付成功处理逻辑

二期正式支付预留：

- `paymentMethod`
- `paymentNo`
- 支付回调服务
- 幂等处理
- 重复通知处理

结论：

- 一期不要把“模拟支付”写死在订单服务里
- 要把“支付确认后处理”独立为可复用方法，后续直接接微信支付回调

## 11. 自动发放与人工履约

### 11.1 自动发放

适用类型：

- 优惠券
- 会员天数
- 会员次数

自动发放实现建议：

- 优惠券：复用 `CouponService.issueCoupon`
- 会员天数/次数：在 `member` 模块新增服务方法

### 11.2 人工履约

适用类型：

- `MANUAL_BENEFIT`
- 需要线下发放的特殊礼品

商户后台需要：

- 待履约列表
- 履约备注
- 完成履约按钮
- 操作日志

## 12. 异常与回滚规则

### 12.1 下单异常

- 商品下架：禁止提交
- 库存不足：禁止提交
- 地址缺失：禁止提交
- 商城关闭：禁止提交

### 12.2 支付异常

- 未支付订单可手动关闭
- 超时未支付订单可定时关闭

### 12.3 兑换异常

- 积分不足：禁止兑换
- 奖励无库存：禁止兑换
- 超过限兑次数：禁止兑换
- 商城关闭：禁止兑换

### 12.4 退款与积分回退

一期建议策略：

- 退款默认走人工审核
- 若已发放积分，退款时写负向积分流水冲正
- 若用户积分已被消耗，允许余额变负，并禁止继续兑换

该策略实现成本低，且符合一期可落地原则。

## 13. 开发任务拆分

### 阶段 1：底座与能力开关

目标：

- 完成数据模型设计
- 接通 P 端商城开关
- 搭建后端 mall 模块框架

任务：

- 修改 `schema.prisma`
- 生成 Prisma migration
- 后端新增 mall 相关 module/controller/service/dto
- 平台 tenant DTO 增加 `mallEnabled`
- 平台 tenant API、类型和页面增加商城开关
- B端路由预留商城菜单

交付：

- 可在 P 端开启/关闭商户商城
- 后端完成商城模块骨架

预计：

- 3 人天

### 阶段 2：商品与购物车

目标：

- 完成商品建档和 C 端商品浏览、购物车

任务：

- 商品分类 CRUD
- 商品和 SKU CRUD
- 小程序商城首页、列表、详情
- 购物车 CRUD
- 商城设置页基础信息

交付：

- 商户可上架商品
- 用户可浏览和加购

预计：

- 4 到 5 人天

### 阶段 3：订单与快递发货

目标：

- 完成订单提交、模拟支付、地址和发货流程

任务：

- 收货地址 CRUD
- 订单预览
- 订单提交
- 模拟支付
- 订单列表/详情
- B端发货、物流单号录入
- C端订单详情和物流展示

交付：

- 用户可完成购买
- 商户可完成发货

预计：

- 4 到 5 人天

### 阶段 4：积分与兑换

目标：

- 完成积分赠送和积分商城

任务：

- 积分赠送规则
- 订单完成发积分
- 奖励管理
- 商品兑换
- 优惠券兑换
- 自定义权益兑换
- 待履约列表
- 履约完成

交付：

- 用户可使用积分兑换奖励
- 商户可处理人工权益履约

预计：

- 5 到 6 人天

### 阶段 5：联调、测试与支付预留

目标：

- 收敛边界问题
- 预留正式支付接入点

任务：

- 完整联调
- 退款/关闭场景校验
- 幂等和库存回滚补强
- 自动化测试补齐
- 支付回调结构预留

交付：

- 一期可稳定上线的商城 MVP

预计：

- 3 到 4 人天

## 14. 文件级改造建议

### 后端

- `apps/backend/prisma/schema.prisma`
- `apps/backend/src/app.module.ts`
- `apps/backend/src/modules/platform/dto/index.ts`
- `apps/backend/src/modules/platform/tenant.service.ts`
- `apps/backend/src/modules/platform/tenant.controller.ts`
- `apps/backend/src/modules/coupon/coupon.service.ts`
- `apps/backend/src/modules/member/member.service.ts`

建议新增：

- `apps/backend/src/modules/mall/**`
- `apps/backend/src/modules/mall-cart/**`
- `apps/backend/src/modules/mall-order/**`
- `apps/backend/src/modules/mall-reward/**`

### P端

- `apps/web-platform/src/api/index.ts`
- `apps/web-platform/src/types/index.ts`
- `apps/web-platform/src/views/tenant/index.vue`

### B端

- `apps/web-owner/src/api/index.ts`
- `apps/web-owner/src/router/index.ts`
- `apps/web-owner/src/views/mall/**`

### 小程序

- `apps/mini-program/src/pages.json`
- `apps/mini-program/src/pages/user/profile/index.vue`
- `apps/mini-program/src/pages/user/my-coupons/index.vue`
- `apps/mini-program/src/pages/mall/**`
- `apps/mini-program/src/services/**`

## 15. 验收标准

- P端可控制商户商城功能开关
- B端可管理商品、库存、奖励和订单
- 小程序可浏览商品、加购、下单、模拟支付
- 小程序可维护收货地址
- B端可发货并录入快递单号
- 订单完成可发积分
- 用户可兑换商品、优惠券、自定义权益
- 商户可处理人工履约奖励
- 所有商城数据按租户隔离

## 16. 建议的开发顺序

推荐严格按以下顺序开发，降低返工：

1. Prisma 模型和迁移
2. P 端商城开关
3. B 端商品管理
4. 小程序商品浏览
5. 购物车和订单预览
6. 模拟支付与订单流转
7. 地址和快递发货
8. 积分赠送
9. 奖励管理与兑换
10. 人工履约
11. 联调与测试

## 17. 后续二期方向

- 微信支付正式接入
- 运费模板
- 自动物流轨迹
- 售后退款流程
- 会员权益和课程包更深度融合
- 套餐特性与商城能力联动
- 商城数据报表
