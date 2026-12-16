#!/usr/bin/env node
/**
 * 租户隔离 CI 门禁（手术 A）
 *
 * 检查以下违规（发现即 exit 1）：
 *  1. 后端业务代码使用 $queryRaw / $executeRaw 等绕过 Prisma 扩展的原始查询
 *  2. $raw（不带租户扩展的原始 client）出现在 platform 模块与 prisma.service.ts 之外
 *  3. 代码里出现 x-tenant-id 请求头（铁律一：租户只来自登录态）
 *  4. 在 prisma 目录之外 new PrismaClient() / 直接 import PrismaClient（绕过租户扩展）
 *
 * 用法：node scripts/check-tenant-isolation.js
 * 返回码：0 = 通过；1 = 有违规
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const backendSrc = path.join(root, 'apps', 'backend', 'src');
const frontendSrcDirs = [
  path.join(root, 'apps', 'mini-program', 'src'),
  path.join(root, 'apps', 'web-owner', 'src'),
  path.join(root, 'apps', 'web-platform', 'src'),
];

function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, out);
    } else if (/\.(ts|js|vue)$/.test(entry.name)) {
      out.push(full);
    }
  }
}

const relOf = (file) => path.relative(root, file).replace(/\\/g, '/');

const backendRules = [
  {
    id: 'raw-query-bypass',
    re: /\$(queryRaw|executeRaw|queryRawUnsafe|executeRawUnsafe)\b/,
    // 健康检查的 `SELECT 1` 探活是唯一豁免，不涉及租户数据
    allow: (rel) => rel === 'apps/backend/src/modules/health/health.service.ts',
  },
  {
    id: '$raw-outside-platform',
    re: /\$raw\b/,
    allow: (rel) =>
      rel.startsWith('apps/backend/src/modules/platform/') ||
      rel === 'apps/backend/src/prisma/prisma.service.ts',
  },
  { id: 'x-tenant-id', re: /x-tenant-id/i, allow: () => false },
  {
    id: 'new-prisma-client',
    re: /new\s+PrismaClient\s*\(/,
    allow: (rel) => rel === 'apps/backend/src/prisma/prisma.service.ts',
  },
  {
    id: 'import-prisma-client',
    re: /import\s*\{[^}]*\bPrismaClient\b/,
    allow: (rel) => rel === 'apps/backend/src/prisma/prisma.service.ts',
  },
];

const frontendRules = [{ id: 'x-tenant-id', re: /x-tenant-id/i, allow: () => false }];

const violations = [];

function scanFile(file, rules) {
  const rel = relOf(file);
  if (rel.endsWith('.spec.ts')) return;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    for (const rule of rules) {
      if (rule.re.test(line) && !rule.allow(rel)) {
        violations.push(`${rel}:${idx + 1} [${rule.id}] ${trimmed.slice(0, 140)}`);
      }
    }
  });
}

const backendFiles = [];
walk(backendSrc, backendFiles);
backendFiles.forEach((f) => scanFile(f, backendRules));

for (const dir of frontendSrcDirs) {
  const files = [];
  walk(dir, files);
  files.forEach((f) => scanFile(f, frontendRules));
}

if (violations.length > 0) {
  console.error(`租户隔离门禁失败：发现 ${violations.length} 处违规`);
  violations.forEach((v) => console.error('  ' + v));
  process.exit(1);
}

console.log(
  `租户隔离门禁通过：扫描 ${backendFiles.length} 个后端文件 + 3 个前端 src 目录，无违规`,
);
