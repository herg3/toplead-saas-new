# 跃顶发布流程

这份文档记录当前低成本、单服务器部署方式下的完整发布流程。原则是：本地只负责改代码，GitHub 负责保存版本，staging 负责上线前验证，production 只从 GitHub 拉取并发布。

## 环境分工

```text
本地开发目录: C:\Users\34485\.cursor\projects\toplede-prod-baseline
GitHub 仓库:   https://github.com/herg3/topleap-saas.git

测试环境代码: /var/www/toplede/apps/toplede-staging
测试环境后端: 127.0.0.1:3001, PM2 toplede-backend-staging, 数据库 toplede_staging
测试环境域名: staging-owner.topleap.cn, staging-platform.topleap.cn, staging-api.topleap.cn

生产环境代码: /var/www/toplede/apps/toplede
生产环境后端: 127.0.0.1:3000, PM2 toplede-backend, 数据库 toplede_prod
生产环境域名: owner.topleap.cn, platform.topleap.cn, api.topleap.cn
```

## 1. 本地开发

每次改代码前先确认本地基于最新 main：

```powershell
cd "C:\Users\34485\.cursor\projects\toplede-prod-baseline"
git checkout main
git pull origin main
```

改完代码后，本地至少检查改动范围：

```powershell
git status --short
git diff --stat
```

能本地构建时，优先先本地构建：

```powershell
cd "C:\Users\34485\.cursor\projects\toplede-prod-baseline\apps\backend"
npm run build

cd "C:\Users\34485\.cursor\projects\toplede-prod-baseline\apps\web-owner"
npm run build

cd "C:\Users\34485\.cursor\projects\toplede-prod-baseline\apps\web-platform"
npm run build
```

## 2. 提交到 GitHub

确认只提交本次相关文件：

```powershell
cd "C:\Users\34485\.cursor\projects\toplede-prod-baseline"
git status --short
git add <本次修改的文件>
git commit -m "一句话说明本次改动"
git push origin main
```

不要再用 WinSCP 手动覆盖生产代码。生产和测试都从 GitHub 拉取版本。

## 3. 更新测试环境分支

测试环境默认使用 `staging` 分支。把 main 的最新提交合并到 staging：

```powershell
cd "C:\Users\34485\.cursor\projects\toplede-prod-baseline"
git checkout staging
git pull origin staging
git merge main
git push origin staging
git checkout main
```

如果 merge 出现冲突，先停下来处理冲突，不要继续发布。

## 4. 发布到测试环境

登录服务器后执行：

```bash
cd /var/www/toplede/apps/toplede-staging
git pull --ff-only origin staging
bash -n ops/scripts/deploy-staging.sh
bash ops/scripts/deploy-staging.sh
```

测试环境发布脚本会安装依赖、生成 Prisma Client、构建后端和两个前端、重启测试 PM2、检查 Nginx，并调用本地健康检查。

## 5. 测试环境验证

先做基础检查：

```bash
pm2 list
curl -i http://127.0.0.1:3001/api/health
curl -I http://staging-owner.topleap.cn
curl -I http://staging-platform.topleap.cn
curl -i http://staging-api.topleap.cn/api/health
```

然后在浏览器验证本次业务功能：

```text
1. 商家后台能登录
2. 平台后台能登录
3. 本次新增或修改的功能能正常操作
4. 老功能没有明显白屏、接口报错、表单字段白名单报错
5. 浏览器控制台没有关键报错
```

测试环境账号密码以测试库里的数据为准，不要用生产库做测试。

## 5.1. 生产发布前数据库备份

如果本次发布涉及数据库结构、初始化数据、支付、订单、会员卡、用户余额、积分等核心数据，生产发布前先手动备份一次：

```bash
/usr/local/bin/topleap-backup-mysql-to-cos
```

备份完成后确认 COS 里能看到最新文件：

```bash
coscli ls cos://topleap-backup-1437298507/mysql-backups/
```

## 6. 打生产发布标签

测试环境通过后，在本地 main 上打标签。标签不会自动生成，需要手动执行：

```powershell
cd "C:\Users\34485\.cursor\projects\toplede-prod-baseline"
git checkout main
git pull origin main
git tag -a release-YYYY-MM-DD-01 -m "production release YYYY-MM-DD-01"
git push origin release-YYYY-MM-DD-01
```

示例：

```powershell
git tag -a release-2026-07-31-01 -m "production release 2026-07-31-01"
git push origin release-2026-07-31-01
```

标签会先保存在本地 Git；执行 `git push origin <标签名>` 后，GitHub 才会保存这个标签。服务器执行 `git fetch origin --tags` 后也能拿到。

## 7. 发布生产环境

常规发布 main：

```bash
cd /var/www/toplede/apps/toplede
git pull --ff-only origin main
bash -n ops/scripts/deploy-production.sh
bash -n ops/scripts/rollback-production.sh
bash ops/scripts/deploy-production.sh
```

如果要发布指定标签：

```bash
cd /var/www/toplede/apps/toplede
DEPLOY_REF=release-YYYY-MM-DD-01 bash ops/scripts/deploy-production.sh
```

生产发布脚本会先记录发布前的 commit，再拉取代码、构建、重启 PM2、检查 Nginx 和健康接口。发布成功后会记录当前 commit。

## 8. 生产发布后验证

发布完成后检查：

```bash
pm2 list
curl -i http://127.0.0.1:3000/api/health
curl -I https://owner.topleap.cn
curl -I https://platform.topleap.cn
curl -i https://api.topleap.cn/api/health
```

再打开浏览器检查：

```text
1. owner.topleap.cn 商家后台首页正常
2. platform.topleap.cn 平台后台首页正常
3. 登录页备案号仍在
4. 本次新增功能正常
5. 老功能没有明显回退
```

## 9. 回滚

发布过程中如果脚本失败，默认会自动回滚到发布前的 commit。

如果发布成功后人工发现问题，手动回滚到上一版：

```bash
cd /var/www/toplede/apps/toplede
bash ops/scripts/rollback-production.sh
```

也可以回滚到指定标签或 commit：

```bash
cd /var/www/toplede/apps/toplede
ROLLBACK_REF=release-YYYY-MM-DD-01 bash ops/scripts/rollback-production.sh
```

回滚只覆盖代码和前端构建产物，不自动回滚数据库。如果本次发布包含数据库结构或数据变更，回滚前必须确认数据库能兼容旧代码，或者准备 MySQL 备份恢复方案。

## 10. 发布纪律

```text
1. 不再手动上传单个源码文件到生产。
2. 所有代码变更先进 GitHub。
3. 生产发布前先走 staging。
4. staging 通过后再打生产标签。
5. 每次生产发布都保留一个 release 标签。
6. apps/backend/.env 只留在服务器，不提交到 GitHub。
7. 用户上传文件暂时留服务器，后续迁移 COS。
8. 数据库变更必须单独确认备份和兼容性。
```