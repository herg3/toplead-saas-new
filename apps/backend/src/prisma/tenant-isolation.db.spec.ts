import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { runWithTenantContext } from '../common/context/tenant.context';
import { TenantIsolationError } from './tenant.extension';

/**
 * 真库跨租户越权测试（手术 A · A-4）。
 *
 * 默认跳过；本地起了 MySQL 后这样跑：
 *   TENANT_DB_TEST=1 DATABASE_URL="mysql://root@127.0.0.1:3307/fitness_saas" \
 *     npx jest --runInBand src/prisma/tenant-isolation.db.spec.ts
 */
const dbTestEnabled = process.env.TENANT_DB_TEST === '1';
const describeDb = dbTestEnabled ? describe : describe.skip;

describeDb('租户隔离（真库，跨租户越权）', () => {
  const prisma = new PrismaService();
  const raw = prisma.$raw;
  const ctxA = { tenantId: 0, tenantSource: 'jwt' as const };
  const ctxB = { tenantId: 0, tenantSource: 'jwt' as const };

  let tenantA = 0;
  let tenantB = 0;
  let ruleA = 0;
  let ruleB = 0;

  // 故意不带 tenantId：走租户级 create 时由 Prisma 扩展自动注入
  const ruleData = (name: string) =>
    ({
      name,
      type: 'MANUAL',
      triggerType: 'manual',
      couponType: 'cash_off',
      couponValue: new Prisma.Decimal(10),
    }) as unknown as Prisma.CouponRuleUncheckedCreateInput;

  beforeAll(async () => {
    await prisma.$connect();

    const a = await raw.tenant.create({ data: { name: `iso-test-A-${Date.now()}` } });
    const b = await raw.tenant.create({ data: { name: `iso-test-B-${Date.now()}` } });
    tenantA = a.id;
    tenantB = b.id;
    ctxA.tenantId = tenantA;
    ctxB.tenantId = tenantB;

    const ra = await raw.couponRule.create({
      data: { ...ruleData('A-rule'), tenantId: tenantA },
    });
    const rb = await raw.couponRule.create({
      data: { ...ruleData('B-rule'), tenantId: tenantB },
    });
    ruleA = ra.id;
    ruleB = rb.id;
  });

  afterAll(async () => {
    if (tenantA && tenantB) {
      await raw.couponRule.deleteMany({ where: { tenantId: { in: [tenantA, tenantB] } } });
      await raw.tenant.deleteMany({ where: { id: { in: [tenantA, tenantB] } } });
    }
    await prisma.$disconnect();
  });

  it('A 租户上下文下 findMany 只能看到 A 的记录（看不到 B）', async () => {
    const rows = await runWithTenantContext(ctxA, async () =>
      prisma.couponRule.findMany({ where: { id: { in: [ruleA, ruleB] } } }),
    );

    expect(rows.map((r) => r.id)).toEqual([ruleA]);
  });

  it('A 租户上下文下按 B 的主键查询返回 null', async () => {
    const row = await runWithTenantContext(ctxA, async () =>
      prisma.couponRule.findFirst({ where: { id: ruleB } }),
    );

    expect(row).toBeNull();
  });

  it('A 租户上下文下 updateMany / deleteMany 动不了 B 的数据', async () => {
    const [u, d] = await runWithTenantContext(ctxA, async () => [
      await prisma.couponRule.updateMany({ where: { id: ruleB }, data: { isEnabled: false } }),
      await prisma.couponRule.deleteMany({ where: { id: ruleB } }),
    ]);

    expect(u.count).toBe(0);
    expect(d.count).toBe(0);
    const still = await raw.couponRule.findUnique({ where: { id: ruleB } });
    expect(still?.isEnabled).toBe(true);
  });

  it('A 上下文下 create 自动写入 tenantId=A', async () => {
    const created = await runWithTenantContext(ctxA, async () =>
      prisma.couponRule.create({ data: ruleData('A-created') }),
    );

    expect(created.tenantId).toBe(tenantA);
  });

  it('查询条件显式写 B 的 tenantId → 抛 TenantIsolationError', async () => {
    await expect(
      runWithTenantContext(ctxA, async () =>
        prisma.couponRule.findMany({ where: { tenantId: tenantB } }),
      ),
    ).rejects.toThrow(TenantIsolationError);
  });

  it('B 租户上下文下能正常看到自己的数据（隔离不是全拦）', async () => {
    const rows = await runWithTenantContext(ctxB, async () =>
      prisma.couponRule.findMany({ where: { id: ruleB } }),
    );

    expect(rows.map((r) => r.id)).toEqual([ruleB]);
  });
});
