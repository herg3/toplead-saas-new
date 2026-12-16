# 小程序分享功能设计

## 背景

当前小程序未接入明确的微信分享能力，代码中没有 `onShareAppMessage`、`onShareTimeline`、`open-type="share"` 或 `showShareMenu`。即使微信右上角存在默认转发入口，也无法稳定携带店铺、课程、活动等上下文，其他微信用户打开后可能缺少 `tenantId`，导致回流到错误页面或门店选择页。

## 目标

- 支持用户把小程序分享给其他微信用户。
- 分享路径必须带上当前店铺 `tenantId`，确保被分享用户打开后进入同一店铺上下文。
- 首版覆盖用户最常分享的页面：首页、店铺选择页、活动列表/详情、课程列表/详情、训练计划/训练档案入口页。
- 支持微信好友转发；支持朋友圈分享的页面使用相同标题和路径策略。
- 不新增后端表，不改变现有业务权限和功能开关。

## 非目标

- 不做分享海报生成。
- 不做分享裂变、邀请奖励、分销、追踪统计。
- 不绕过登录权限。需要登录的页面被打开后仍按现有登录逻辑处理。
- 不把关闭的功能通过分享强行开放。活动、训练计划等仍受店铺功能开关和后端权限校验控制。

## 分享范围

### 店铺选择页

- 分享标题：`发现一个训练场馆`
- 分享路径：`/pages/tenant-select/index`
- 使用场景：未选择门店时推荐小程序。

### 用户首页

- 分享标题：`${storeName} · 预约训练`
- 分享路径：`/pages/user/home/index?tenantId=${tenantId}`
- 分享图片：优先店铺 Banner，其次店铺列表图。

### 热门活动

- 活动列表分享路径：`/pages/user/activity/index?tenantId=${tenantId}`
- 活动详情分享路径：`/pages/user/activity-detail/index?id=${activityId}&tenantId=${tenantId}`
- 分享标题：活动详情使用活动标题，列表使用 `${storeName} · 热门活动`
- 分享图片：详情页优先活动封面。

### 课程

- 课程列表分享路径：`/pages/user/course-list/index?tenantId=${tenantId}`
- 课程详情分享路径：`/pages/user/course-detail/index?id=${courseId}&tenantId=${tenantId}`
- 分享标题：课程详情使用课程名称，列表使用 `${storeName} · 课程预约`
- 分享图片：详情页优先课程封面。

### 训练档案与训练计划

- 训练档案列表：`/pages/user/training-record/index?tenantId=${tenantId}`
- 训练计划列表：`/pages/user/training-plan/index?tenantId=${tenantId}`
- 这两类页面仍要求登录；分享只负责带入店铺上下文。

## 技术方案

### 1. 新增分享工具

在 `apps/mini-program/src/utils/share.ts` 新增公共方法：

- `getCurrentTenantId()`
- `buildSharePath(path, query)`
- `buildTenantShareQuery(query)`
- `buildTimelineQuery(query)`
- `getShareImage(...candidates)`
- `enableShareMenu()`
- `applySharedTenant(options)`

页面进入时调用 `applySharedTenant(options)`，从 `tenantId`、`tenant_id` 或分享二维码参数中恢复店铺上下文。

### 2. 页面接入分享生命周期

在目标页面引入：

- `onShareAppMessage`
- `onShareTimeline`

返回统一结构：

```ts
{
  title,
  path,
  imageUrl,
}
```

朋友圈分享不支持完整 `path` 字段时，按微信能力使用 `query` 携带参数。

### 3. 分享菜单

在可分享页面 `onShow` 或 `onLoad` 中调用：

```ts
uni.showShareMenu({
  withShareTicket: true,
  menus: ['shareAppMessage', 'shareTimeline'],
})
```

如果运行端不支持朋友圈菜单，应静默失败，不影响页面。

### 4. 被分享打开时的门店上下文

被分享用户打开页面时：

- 优先读取页面 query 中的 `tenantId` / `tenant_id`。
- 写入 `uni.setStorageSync('tenantId', tenantId)`。
- 如页面依赖主题，调用现有 `getPublicTheme(tenantId)` 刷新主题。
- 若缺少 `tenantId`，保持现有 `App.vue` 的门店选择兜底。

## 风险与验证

- 微信开发者工具和真机必须验证分享路径，因为 H5 构建无法完全模拟微信分享生命周期。
- 分享到需要登录的页面时，被分享用户可能先进入登录流程；这属于预期行为。
- 如果活动或课程被下架，详情页应保留现有空态/错误提示，不在分享层额外兜底。
- 分享图片必须使用微信可访问的合法域名；本地开发环境可先验证路径参数，正式上线前再验图片展示。

## 验证清单

- 微信好友分享首页，另一个微信用户打开后仍是同一店铺。
- 分享活动详情，打开后进入同一活动详情。
- 分享课程详情，打开后进入同一课程详情。
- 分享训练档案/训练计划，未登录用户按现有登录逻辑处理，登录后仍保留店铺上下文。
- 关闭热门活动开关后，分享活动列表或详情不能绕过后端校验。
- 重新进入小程序后，本地原有选择店铺不被无效分享参数污染。
