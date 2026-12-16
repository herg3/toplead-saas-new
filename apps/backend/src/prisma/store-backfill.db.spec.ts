import { PrismaClient } from '@prisma/client';
import { backfillStores } from './store-backfill';

/**
 * 真库测试：手术 B 的存量门槛店回填。
 * 默认跳过；跑法：
 *   TENANT_DB_TEST=1 DATABASE_URL="mysql://root@127.0.0.1:3307/fitness_saas" \
 *     npx jest --runInBand src/prisma/store-backfill.db.spec.ts
 */
const dbTestEnabled = process.env.TENANT_DB_TEST === '1';
const describeDb = dbTestEnabled ? describe : describe.skip;

describeDb('门店回填（真库）', () => {
  const prisma = new PrismaClient();
  const suffix = String(Date.now());
  const inviteA = `SBA${suffix}`;
  const inviteB = `SBB${suffix}`;
  let tenantA = 0;
  let tenantB = 0;

  beforeAll(async () => {
    await prisma.$connect();
    const a = await prisma.tenant.create({
      data: { name: `store-backfill-A-${suffix}`, inviteCode: inviteA },
    });
    const b = await prisma.tenant.create({
      data: { name: `store-backfill-B-${suffix}`, inviteCode: inviteB },
    });
    tenantA = a.id;
    tenantB = b.id;
  });

  afterAll(async () => {
    if (tenantA && tenantB) {
      await prisma.store.deleteMany({ where: { tenantId: { in: [tenantA, tenantB] } } });
      await prisma.tenant.deleteMany({ where: { id: { in: [tenantA, tenantB] } } });
    }
    await prisma.$disconnect();
  });

  it('为每个租户生成一家默认门店并平移 inviteCode', async () => {
    const first = await backfillStores(prisma);
    expect(first.storesCreated).toBeGreaterThanOrEqual(2);

    const storeA = await prisma.store.findFirst({ where: { tenantId: tenantA } });
    const storeB = await prisma.store.findFirst({ where: { tenantId: tenantB } });

    expect(storeA).not.toBeNull();
    expect(storeA?.inviteCode).toBe(inviteA);
    expect(storeA?.code).toBe('S001');
    expect(storeB?.inviteCode).toBe(inviteB);
  });

  it('重复执行幂等：不会为同一租户再建第二家门店', async () => {
    const second = await backfillStores(prisma);
    expect(second.storesCreated).toBe(0);

    const count = await prisma.store.count({ where: { tenantId: { in: [tenantA, tenantB] } } });
    expect(count).toBe(2);
  });
});
