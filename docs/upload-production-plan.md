# 上传生产终态方案

## 目标

当前项目已经从直接公开 `/uploads/...` 迁移到“原始上传路径持久化 + 响应层短期签名 URL 展示”的过渡方案。生产终态目标是：

- 业务表和接口继续保存稳定资源标识，不保存临时签名 URL。
- 上传文件默认私有读，所有访问都经过业务授权或公开白名单。
- 可平滑从本地 `uploads` 迁移到对象存储，不破坏历史 `/uploads/...` 数据。
- 生产环境不默认公开本地 `/uploads` 静态目录。

## 生产推荐模式

推荐使用对象存储私有桶，例如腾讯云 COS、阿里云 OSS、七牛云 Kodo 或兼容 S3 的私有存储。当前代码不直接绑定供应商 SDK，后续选型后再实现适配层。

建议抽象配置：

- `UPLOAD_STORAGE_DRIVER=local|object`
- `UPLOAD_DIR=./uploads`
- `UPLOAD_OBJECT_BUCKET=`
- `UPLOAD_OBJECT_REGION=`
- `UPLOAD_OBJECT_ENDPOINT=`
- `UPLOAD_OBJECT_CDN_ORIGIN=`
- `UPLOAD_SIGNED_URL_TTL_SECONDS=300`
- `UPLOAD_PUBLIC_ACCESS=`
- `UPLOAD_LOCAL_PRODUCTION_ACK=`

当前阶段允许 `UPLOAD_STORAGE_DRIVER=local` 作为过渡，但生产必须显式配置 `UPLOAD_LOCAL_PRODUCTION_ACK=true`，表示已接受本地磁盘、备份、扩容和容器重启导致文件丢失的风险。

## 访问策略

公开展示资源：

- 仅允许 `logo`、`banner`、`images` 三类公开展示资源通过 `POST /api/upload/public-signed-url` 获取短期签名 URL。
- 小程序、老板端和平台端只在展示层解析签名 URL，不写入表单或 store 的持久化字段。

受保护资源：

- `avatar`、证件、反馈截图、审核材料等不加入公开签名白名单。
- 受保护资源只允许后端业务接口在已经完成登录态、角色、租户或资源归属校验后，通过响应层返回短期签名 URL。
- 不新增客户端任意头像或证件签名接口。

本地静态目录：

- 开发环境默认可以公开 `/uploads`，便于调试。
- 生产环境禁止 `UPLOAD_PUBLIC_ACCESS=true`。
- 生产环境若仍使用本地存储，必须通过 `/api/upload/private/...` 签名访问，不直接暴露 `/uploads`。

## 历史数据迁移

历史数据库字段中已有 `/uploads/...` 路径，迁移到对象存储时按以下步骤处理：

1. 冻结或限流上传入口，确认迁移窗口。
2. 扫描业务表中的 `/uploads/{type}/{filename}` 字段，生成迁移清单。
3. 将本地文件按相同 key 迁移到对象存储，例如 `uploads/avatar/a.jpg`。
4. 保持数据库字段不变，签名服务根据 driver 将同一个 key 转换为对象存储签名 URL。
5. 对缺失文件输出迁移失败清单，不删除数据库字段。
6. 灰度切换 `UPLOAD_STORAGE_DRIVER=object`，观察签名访问、缓存命中和错误率。
7. 验证通过后，归档本地 `uploads` 备份，再停止本地文件写入。

## 安全校验

当前必须保留：

- 路径白名单：只接受 `/uploads/{logo|banner|avatar|images}/{filename}` 形态。
- 路径穿越防护：拒绝 `..`、子目录和未知类型。
- 短期签名：默认 300 秒，最大 3600 秒。
- 生产禁止公开本地 `/uploads`。

后续需要补齐：

- 文件类型白名单和 MIME sniffing 双重校验。
- 图片重编码或病毒扫描。
- 单租户容量限制和上传审计日志。
- 对象存储回调或异步扫描失败后的资源隔离策略。

## 验证清单

- 后端构建通过。
- `UploadService` 单测覆盖签名、公开白名单、路径穿越和缺失文件。
- 生产配置校验拒绝 `UPLOAD_PUBLIC_ACCESS=true`。
- 生产配置校验要求本地上传过渡模式必须显式设置 `UPLOAD_LOCAL_PRODUCTION_ACK=true`。
- 前端构建通过，展示层不持久化签名 URL。
