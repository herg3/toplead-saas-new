# Fitness SaaS Platform

## 📋 项目简介

基于 NestJS + Prisma + Vue3 的多租户健身场馆管理 SaaS 平台。

## 🏗️ 项目架构

```
fitness-saas/
├── apps/
│   ├── backend/              # NestJS 后端服务
│   ├── mini-program/         # Uni-app 小程序（会员端 + 教练端）
│   ├── web-owner/            # Vue3 老板端管理后台
│   └── web-platform/         # Vue3 平台端管理后台
├── packages/
│   ├── types/                # 共享 TypeScript 类型
│   └── utils/                # 共享工具函数
└── docs/                     # 项目文档
```

## 🚀 技术栈

### 后端
- **框架**: NestJS + TypeScript
- **ORM**: Prisma
- **数据库**: MySQL 8.0
- **缓存**: Redis
- **认证**: JWT (Access Token + Refresh Token)

### 前端小程序
- **框架**: Uni-app + Vue 3 + TypeScript
- **UI 库**: uView Plus
- **状态管理**: Pinia

### 前端 Web
- **框架**: Vue 3 + TypeScript + Vite
- **UI 库**: Element Plus
- **状态管理**: Pinia
- **路由**: Vue Router 4

## 📦 快速开始

### 1. 克隆项目

```bash
git clone <repository-url>
cd fitness-saas
```

### 2. 安装后端依赖

```bash
cd apps/backend
npm install
```

### 3. 配置环境变量

```bash
cp .env.example .env
# 修改 .env 中的配置
```

### 4. 初始化数据库

```bash
# 生成 Prisma Client
npm run prisma:generate

# 执行数据库迁移
npm run prisma:migrate

# 导入种子数据
npm run prisma:seed
```

### 5. 启动后端服务

```bash
npm run start:dev
```

## 🗄️ 数据库设计

详见 [Prisma Migration Guide](./docs/prisma-migration-guide.md)

### 核心特性

- ✅ 多租户隔离（所有业务表包含 `tenant_id`）
- ✅ RBAC 权限体系（PLATFORM/OWNER/COACH/USER）
- ✅ 动态主题系统（品牌定制）
- ✅ 内容安全审核（微信内容安全 API）
- ✅ 完整的索引优化

## 🔐 测试账号

| 角色 | 手机号 | 密码 | 商户 |
|------|--------|------|------|
| 平台管理员 | 13800000000 | Admin@123456 | - |
| 测试老板 | 13800000001 | Owner@123456 | 测试健身房 |
| 测试教练 | 13800000002 | Coach@123456 | 测试健身房 |
| 测试会员 | 13800000003 | Member@123456 | 测试健身房 |

## 📚 开发规范

详见 [.cursorrules](./.cursorrules)

### 核心原则

1. **多租户隔离**: 所有业务查询必须带 `tenantId`
2. **权限验证**: 所有接口必须添加权限守卫
3. **类型安全**: 禁止使用 `any`，开启 TypeScript strict 模式
4. **测试覆盖**: 单元测试覆盖率 > 80%
5. **代码规范**: 遵循 ESLint + Prettier 规范

## 📖 文档

- [Prisma 迁移指南](./docs/prisma-migration-guide.md)
- [API 接口文档](./docs/api.md) (待完善)
- [部署文档](./docs/deployment.md) (待完善)

## 🛠️ 开发工具

- [Prisma Studio](https://www.prisma.io/studio) - 数据库可视化管理
- [Postman](https://www.postman.com/) - API 测试
- [Redis Commander](https://github.com/joeferner/redis-commander) - Redis 可视化

## ⚠️ 注意事项

1. **生产环境**: 务必修改所有默认密码和密钥
2. **数据备份**: 定期备份数据库
3. **安全审计**: 定期检查依赖包漏洞
4. **性能监控**: 使用 APM 工具监控服务性能
5. **日志管理**: 敏感信息必须脱敏

## 📄 License

MIT

## 👥 贡献者

Fitness SaaS Team
