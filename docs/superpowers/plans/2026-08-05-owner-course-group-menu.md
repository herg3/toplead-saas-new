# Owner Course Group Menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a standalone merchant-side “拼团管理” menu and page for course group rules and sessions.

**Architecture:** Keep the change scoped to `apps/web-owner`. Register a new route/menu entry and create one Vue page that consumes the existing `courseGroupApi` and `courseApi` wrappers. Add a lightweight source-level regression script because the owner frontend has no test runner.

**Tech Stack:** Vue 3, Vue Router, Element Plus, TypeScript, PowerShell verification script.

---

### Task 1: Add Source Regression Check

**Files:**
- Create: `scripts/check-owner-course-group-menu.ps1`

- [ ] **Step 1: Write the failing check**

Create a PowerShell script that fails until:
- owner router contains `CourseGroup`, `course-group`, and `拼团管理`
- owner page exists at `apps/web-owner/src/views/course-group/index.vue`
- page uses `courseGroupApi`, `courseApi`, `getRules`, `getSessions`, `createRule`, `updateRule`, `updateRuleStatus`, and `cancelSession`

- [ ] **Step 2: Run check to verify it fails**

Run: `powershell -ExecutionPolicy Bypass -File scripts/check-owner-course-group-menu.ps1`
Expected: non-zero exit because page and route do not exist yet.

- [ ] **Step 3: Commit the failing check**

Commit message: `test: add owner course group menu check`

### Task 2: Add Route And Page

**Files:**
- Modify: `apps/web-owner/src/router/index.ts`
- Create: `apps/web-owner/src/views/course-group/index.vue`

- [ ] **Step 1: Add route/menu entry**

Add a route child under the main layout:
- `path: 'course-group'`
- `name: 'CourseGroup'`
- component: `@/views/course-group/index.vue`
- `meta.title: '拼团管理'`
- icon: `Ticket`
- roles: `['OWNER']`

- [ ] **Step 2: Create page shell**

Build a page with title, toolbar, and Element Plus tabs:
- `拼团规则`
- `拼团记录`

- [ ] **Step 3: Implement rule list and rule form**

Use `courseGroupApi.getRules`, `createRule`, `updateRule`, `updateRuleStatus`.
Use `courseApi.getList({ page: 1, pageSize: 100, status: 1 })` to populate course options.
Validate:
- course required
- price >= 0
- participants >= 2
- valid minutes >= 1
- max groups empty or >= 1
- group price must not exceed selected course price when course price exists

- [ ] **Step 4: Implement session list and cancellation**

Use `courseGroupApi.getSessions` and `cancelSession`.
Only show cancel action for `PENDING` sessions.
Refresh session list after cancellation.

- [ ] **Step 5: Run source check**

Run: `powershell -ExecutionPolicy Bypass -File scripts/check-owner-course-group-menu.ps1`
Expected: exit 0.

- [ ] **Step 6: Run frontend build**

Run in `apps/web-owner`: `npm run build`
Expected: `vue-tsc` and `vite build` complete successfully.

- [ ] **Step 7: Commit implementation**

Commit message: `feat: add owner course group management page`