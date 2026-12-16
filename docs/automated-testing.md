# 四端自动化测试流程

仓库根目录已经提供统一入口，用来对四端执行可落地的自动化校验。

## 运行方式

在仓库根目录执行：

```bash
npm run test:all
```

按端单独执行：

```bash
npm run test:backend
npm run test:web-owner
npm run test:web-platform
npm run test:mini-program
```

也可以直接运行脚本并指定目标：

```bash
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-all.ps1 -Target backend
```

## 覆盖范围

### Backend

- 执行现有 Jest 单元测试。
- 检测 `http://127.0.0.1:3000/api/docs` 是否可用。
- 如果本地没有运行中的后端，则自动尝试从 `apps/backend/dist/main.js` 拉起服务。
- 对公开接口做烟测：
  - `/api/docs`
  - `/api/theme/public`
  - `/api/course/public/schedule`
  - `/api/service/public/list`
  - `/api/tenant/public/list`

### Web Owner

- 执行生产构建。
- 检查 `dist/index.html` 和初始静态资源是否完整。
- 启动 `vite preview`，对关键路由和资源做 HTTP 烟测：
  - `/`
  - `/login`
  - `/dashboard`
  - `/coach`
  - `/theme`

### Web Platform

- 执行生产构建。
- 检查 `dist/index.html` 和初始静态资源是否完整。
- 启动 `vite preview`，对关键路由和资源做 HTTP 烟测：
  - `/`
  - `/login`
  - `/dashboard`
  - `/tenant`
  - `/finance`

### Mini Program

- 执行 `mp-weixin` 构建。
- 校验 `pages.json` 中所有页面的编译产物是否生成。
- 校验编译后的 `app.json`、`custom-tab-bar`、`components/CustomTabBar` 是否完整。
- 对最近修复过的关键文件做回归检查：
  - `pages/user/my-coach/index.wxml`
  - `pages/user/profile/index.wxml`
  - `pages/user/home/index.wxml`
  - `components/CustomTabBar/index.wxml`
  - `utils/navigation.js`

## 说明

- 这套流程不依赖新增第三方测试框架，适合当前离线环境直接执行。
- 当前统一入口是 Windows PowerShell 脚本，和现有开发环境一致。
- 两个 Web 端目前采用“构建 + 预览服务 + 资源/路由烟测”的方式，重点覆盖构建产物完整性和预览可访问性。
- 小程序在当前环境下没有接入微信开发者工具自动化驱动，因此这部分以编译产物和关键回归点校验为主。
