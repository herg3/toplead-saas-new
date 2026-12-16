# 商家端拼团管理独立菜单设计

> **Goal:** 在商家端新增一个独立的“拼团管理”菜单，允许商家配置拼团规则、查看拼团场次并执行取消操作，复用现有后端 `course-group` 接口，不影响课程管理等既有页面。

**Architecture:** `web-owner` 增加一个 OWNER 角色菜单路由 `/course-group`。页面采用单页双标签结构：`拼团规则` 负责规则列表、新建、编辑、启停；`拼团记录` 负责拼团场次列表和取消。前端直接调用现有 `courseGroupApi`，在表单层补齐与后端一致的校验，避免提交前再出现字段错误。

**Tech Stack:** Vue 3, Vue Router, Element Plus, existing `@/api` request wrapper.

---

### Current State
- `apps/web-owner/src/api/index.ts` already exposes `courseGroupApi`.
- Backend already exposes owner rule/session endpoints.
- `web-owner` sidebar is driven by router `meta`, so adding a route is enough to surface a menu item.

### Scope
- Add one sidebar menu entry.
- Add one new page.
- No backend schema or endpoint changes unless build reveals a type mismatch.
- No change to customer/user-facing mini program.

### UI / Route
- Add route `path: 'course-group'`, `name: 'CourseGroup'`, `meta.title: '拼团管理'`, icon `Ticket`, roles `['OWNER']`.
- Page top area: title + short description.
- Tabs:
  - `拼团规则`
  - `拼团记录`
- Rule tab:
  - table columns: 课程, 拼团价, 成团人数, 有效期, 最大成团数, 状态, 操作
  - actions: 新增, 编辑, 启用/停用
  - dialog fields: course, group price, required participants, valid minutes, max groups, status
- Session tab:
  - filters: course, status
  - table columns: 课程, 拼团价, 已参与人数, 剩余人数, 状态, 创建时间, 到期时间, 操作
  - action: 取消（仅 pending）
- Keep the page style aligned with the existing owner console, without extra global navigation changes.

### Data Flow
- Route load -> fetch rule list.
- Submit -> disable actions while request is in flight.
- Store money in cents and display in yuan, matching the rest of the owner console.
- Cancel action accepts an optional reason.
- If one tab fails to load, keep the page usable and show an empty/error state for that tab only.

### Validation
- `requiredParticipants >= 2`
- `validMinutes > 0`
- `groupPriceCents >= 0`
- `groupPriceCents <= course price` when the selected course has a price
- status limited to `ACTIVE` / `DISABLED`
- only active, owned courses can be selected

### Files
- Modify `apps/web-owner/src/router/index.ts`
- Create `apps/web-owner/src/views/course-group/index.vue`
- Optional split if the page grows: `apps/web-owner/src/views/course-group/components/*.vue`
- No backend file changes expected

### Testing
- Run `npm run build` in `apps/web-owner`
- Smoke test: sidebar shows `拼团管理`, the page opens, both tabs render, and there are no runtime errors on open
- Confirm save/cancel actions hit the existing endpoints

### Acceptance Criteria
- 商家端侧边栏出现独立 `拼团管理`
- 规则可新增、编辑、启用、停用
- 场次可查询并取消
- 页面无白屏、无 runtime error
- 构建通过