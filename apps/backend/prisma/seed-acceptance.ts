/**
 * 真机验收用的最小种子数据（幂等，可重复执行）：
 *   - 平台超管：admin / 123456
 *   - 租户「示例健身房」+ 默认门店 S001
 *   - 租户老板：user / 123456（OWNER，绑定默认门店）
 *
 * 跑法：DATABASE_URL="mysql://root@127.0.0.1:3307/fitness_saas" npx ts-node prisma/seed-acceptance.ts
 */
import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('123456', 10);

  // 1) 平台超管 admin / 123456（平台登录按 phone 或 nickname 匹配 + role=PLATFORM）
  const admin = await prisma.user.upsert({
    where: { phone: 'admin' },
    update: { password, role: UserRole.PLATFORM, status: 1, nickname: 'admin' },
    create: { phone: 'admin', nickname: 'admin', password, role: UserRole.PLATFORM, status: 1 },
  });

  // 2) 租户 + 默认门店 + 主题
  let tenant = await prisma.tenant.findFirst({ where: { name: '示例健身房' } });
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: {
        name: '示例健身房',
        phone: '400-000-0000',
        address: '示例地址 1 号',
        businessHours: '09:00-21:00',
        inviteCode: 'DEMO123',
        status: 1,
      },
    });
  }

  let store = await prisma.store.findFirst({ where: { tenantId: tenant.id, code: 'S001' } });
  if (!store) {
    store = await prisma.store.create({
      data: {
        tenantId: tenant.id,
        name: tenant.name,
        code: 'S001',
        address: tenant.address,
        phone: tenant.phone,
        businessHours: tenant.businessHours,
        inviteCode: tenant.inviteCode,
        status: 1,
      },
    });
  }

  await prisma.tenantTheme.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: { tenantId: tenant.id, storeName: tenant.name },
  });

  // 3) 租户老板 user / 123456
  const owner = await prisma.user.upsert({
    where: { phone: 'user' },
    update: { password, role: UserRole.OWNER, status: 1, nickname: 'user' },
    create: { phone: 'user', nickname: 'user', password, role: UserRole.OWNER, status: 1 },
  });

  await prisma.tenantUser.upsert({
    where: { tenantId_userId: { tenantId: tenant.id, userId: owner.id } },
    update: { role: UserRole.OWNER, storeId: store.id },
    create: { tenantId: tenant.id, userId: owner.id, role: UserRole.OWNER, storeId: store.id },
  });

  // 4) 店长 manager / 123456、前台 front / 123456（PRD §2.2 三角色）
  for (const [phone, role] of [
    ['manager', UserRole.MANAGER],
    ['front', UserRole.FRONT_DESK],
  ] as const) {
    const staffUser = await prisma.user.upsert({
      where: { phone },
      update: { password, role, status: 1, nickname: phone },
      create: { phone, nickname: phone, password, role, status: 1 },
    });
    await prisma.tenantUser.upsert({
      where: { tenantId_userId: { tenantId: tenant.id, userId: staffUser.id } },
      update: { role, storeId: store.id },
      create: { tenantId: tenant.id, userId: staffUser.id, role, storeId: store.id },
    });
  }

  console.log(
    JSON.stringify({ adminId: admin.id, tenantId: tenant.id, storeId: store.id, ownerId: owner.id }),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
