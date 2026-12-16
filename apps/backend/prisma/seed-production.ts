/**
 * 文件路径: prisma/seed-production.ts
 * 功能: 生产初始化数据，不写入演示用户、课程、排课或测试申请。
 * 运行: npm run prisma:seed:prod
 */

import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required env: ${name}`);
  }
  return value;
}

function optionalEnv(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

async function upsertPlatformAdmin() {
  const phone = requiredEnv('PLATFORM_ADMIN_PHONE');
  const password = requiredEnv('PLATFORM_ADMIN_PASSWORD');
  const nickname = optionalEnv('PLATFORM_ADMIN_NICKNAME') || '平台超级管理员';
  const hashedPassword = await bcrypt.hash(password, 10);

  const admin = await prisma.user.upsert({
    where: { phone },
    update: {
      password: hashedPassword,
      nickname,
      role: UserRole.PLATFORM,
      status: 1,
    },
    create: {
      phone,
      password: hashedPassword,
      nickname,
      role: UserRole.PLATFORM,
      status: 1,
    },
  });

  console.log(`Platform admin ready: ${admin.phone}`);
}

async function upsertSubscriptionPlans() {
  const plans = [
    { name: 'BASIC', displayName: '基础版', price: 99, yearlyPrice: 999, maxUsers: 50, maxCourses: 10, maxCoaches: 3, commissionRate: 0.05 },
    { name: 'PRO', displayName: '专业版', price: 299, yearlyPrice: 2999, maxUsers: 200, maxCourses: 50, maxCoaches: 10, commissionRate: 0.03 },
    { name: 'ENTERPRISE', displayName: '企业版', price: 999, yearlyPrice: 9999, maxUsers: -1, maxCourses: -1, maxCoaches: -1, commissionRate: 0.02 },
  ];

  for (let i = 0; i < plans.length; i++) {
    await prisma.subscriptionPlan.upsert({
      where: { id: i + 1 },
      update: { ...plans[i], sortOrder: i, status: 1 },
      create: { id: i + 1, ...plans[i], sortOrder: i, status: 1 },
    });
  }

  console.log(`Subscription plans ready: ${plans.length}`);
}

async function upsertOfficialTenant() {
  const name = optionalEnv('INITIAL_TENANT_NAME');
  const ownerPhone = optionalEnv('INITIAL_TENANT_OWNER_PHONE');
  const ownerPassword = optionalEnv('INITIAL_TENANT_OWNER_PASSWORD');

  if (!name && !ownerPhone && !ownerPassword) {
    console.log('Initial tenant skipped');
    return;
  }
  if (!name || !ownerPhone || !ownerPassword) {
    throw new Error('INITIAL_TENANT_NAME, INITIAL_TENANT_OWNER_PHONE and INITIAL_TENANT_OWNER_PASSWORD must be set together');
  }

  const tenant = await prisma.tenant.upsert({
    where: { id: Number(optionalEnv('INITIAL_TENANT_ID') || 1) },
    update: {
      name,
      phone: optionalEnv('INITIAL_TENANT_PHONE') || ownerPhone,
      address: optionalEnv('INITIAL_TENANT_ADDRESS'),
      description: optionalEnv('INITIAL_TENANT_DESCRIPTION'),
      status: 1,
    },
    create: {
      id: Number(optionalEnv('INITIAL_TENANT_ID') || 1),
      name,
      phone: optionalEnv('INITIAL_TENANT_PHONE') || ownerPhone,
      address: optionalEnv('INITIAL_TENANT_ADDRESS'),
      description: optionalEnv('INITIAL_TENANT_DESCRIPTION'),
      status: 1,
      mallEnabled: false,
      scheduleExportEnabled: false,
      trainingPlanEnabled: false,
      activityEnabled: false,
    },
  });

  await prisma.tenantTheme.upsert({
    where: { tenantId: tenant.id },
    update: { storeName: name },
    create: { tenantId: tenant.id, storeName: name },
  });

  await prisma.mallConfig.upsert({
    where: { tenantId: tenant.id },
    update: { enabled: tenant.mallEnabled },
    create: { tenantId: tenant.id, enabled: tenant.mallEnabled },
  });

  const owner = await prisma.user.upsert({
    where: { phone: ownerPhone },
    update: {
      password: await bcrypt.hash(ownerPassword, 10),
      role: UserRole.OWNER,
      status: 1,
    },
    create: {
      phone: ownerPhone,
      password: await bcrypt.hash(ownerPassword, 10),
      nickname: optionalEnv('INITIAL_TENANT_OWNER_NICKNAME') || '商家管理员',
      role: UserRole.OWNER,
      status: 1,
    },
  });

  await prisma.tenantUser.upsert({
    where: { tenantId_userId: { tenantId: tenant.id, userId: owner.id } },
    update: { role: UserRole.OWNER },
    create: { tenantId: tenant.id, userId: owner.id, role: UserRole.OWNER },
  });

  console.log(`Initial tenant ready: ${tenant.name}`);
}

async function main() {
  console.log('Starting production seed...');
  await upsertPlatformAdmin();
  await upsertSubscriptionPlans();
  await upsertOfficialTenant();
  console.log('Production seed completed.');
}

main()
  .catch((error) => {
    console.error('Production seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
