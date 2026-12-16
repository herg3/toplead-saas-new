# 本地运维模拟设计文档

## 目标

本地运维模拟用于在正式购买服务器、域名、云存储和接入真实微信支付之前，先把“可运维”的基本动作练熟：启动、停止、状态检查、数据库健康检查、日志归档、数据库备份和部署配置模板。

本方案不是最终生产运维系统。它的价值是把后续上线所需的流程、命令和检查点提前固化，减少上线时临时排查的风险。

## 范围

P0 范围：

- 后端提供 `GET /api/health` 健康检查接口，返回应用、运行时间和数据库连通性。
- 本地 PowerShell 脚本模拟服务启停、状态检查、MySQL 备份和日志归档。
- 提供 PM2 和 Nginx 模板，方便未来迁移到 Linux 服务器时改造。
- 所有脚本不写入真实密钥，不把数据库密码输出到日志。

暂不纳入 P0：

- Docker Compose、Kubernetes、Prometheus、Grafana、ELK。
- 真实微信支付监控、退款对账和支付回调告警。
- 云存储对象生命周期、CDN 回源和 HTTPS 证书自动续期。
- 生产环境自动发布流水线。

## 本地目录约定

- `.ops/`: 本地运维运行态目录，保存 pid 文件和本地脚本日志，不应提交。
- `.ops/logs/`: 本地启动脚本输出日志。
- `.ops/logs/archive/`: 日志归档目录。
- `backups/mysql/`: 本地 MySQL 备份输出目录，不应提交。
- `scripts/ops/`: 运维模拟脚本。
- `ops/pm2/`: PM2 模板。
- `ops/nginx/`: Nginx 模板。

## 健康检查接口

接口：`GET /api/health`

返回示例：

```json
{
  "status": "ok",
  "timestamp": "2026-05-22T12:00:00.000Z",
  "uptimeSeconds": 120,
  "environment": "development",
  "database": {
    "status": "ok",
    "latencyMs": 8
  }
}
```

数据库不可用时接口仍返回 JSON，`status` 为 `degraded`，`database.status` 为 `error`。本地状态脚本据此判断后端是否真的可用，避免只看进程存在但接口不可用。

## 脚本设计

### 启动

`scripts/ops/start-local-ops.ps1`

- 默认启动后端和商家后台。
- 可通过 `-WithPlatform` 同时启动平台后台。
- 写入 `.ops/*.pid`，日志写入 `.ops/logs/*.log`。
- 启动前检查目标端口和已有 pid，减少重复启动。

### 停止

`scripts/ops/stop-local-ops.ps1`

- 只停止 `.ops/*.pid` 记录的进程。
- 不扫描和杀掉任意 Node 进程，避免误伤用户正在运行的其他开发服务。

### 状态

`scripts/ops/status-local-ops.ps1`

- 检查 pid 文件对应进程是否存在。
- 检查端口监听。
- 请求 `GET /api/health`，展示后端和数据库状态。
- 检查商家后台和平台后台本地 HTTP 是否可访问。

### 备份

`scripts/ops/backup-mysql.ps1`

- 优先从参数读取 MySQL 连接信息。
- 参数缺省时读取 `apps/backend/.env` 里的 `DATABASE_URL`。
- 使用 `mysqldump` 输出到 `backups/mysql/`。
- 支持 `-RetentionDays` 清理过旧备份。
- 不打印数据库密码。

### 日志归档

`scripts/ops/rotate-local-logs.ps1`

- 把根目录历史开发日志和 `.ops/logs` 中的日志压缩归档。
- 默认仅归档，不删除归档文件。
- 运行中被锁定的日志会跳过，避免一个活跃日志导致整个归档失败。
- 建议在停止本地服务后执行。

## 上线迁移思路

本地模拟跑通后，生产上线可以按以下顺序推进：

1. 服务器准备：Node、MySQL、Nginx、PM2 或 Docker、系统防火墙。
2. 域名和 HTTPS：备案/解析、证书、Nginx 反代。
3. 数据库：生产库初始化、迁移、备份策略和恢复演练。
4. 静态资源：对象存储、CDN、上传回迁、签名访问。
5. 微信：小程序合法域名、真实 AppID/Secret、微信支付商户号和回调地址。
6. 压测：先压核心只读接口，再压登录、下单、支付模拟链路。
7. 运维：日志、告警、备份、发布回滚、监控面板和操作手册。

## 验收标准

- `GET /api/health` 能返回后端和数据库状态。
- `start-local-ops.ps1` 能启动后端和商家后台，并写入 pid/log。
- `status-local-ops.ps1` 能识别后端、数据库和前端页面状态。
- `stop-local-ops.ps1` 能停止本脚本启动的服务。
- `backup-mysql.ps1` 在本地有 `mysqldump` 时能生成 SQL 备份。
- PM2/Nginx 模板不含真实密钥，可作为后续服务器配置起点。
