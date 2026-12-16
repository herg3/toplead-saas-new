import {
  PLATFORM_TABLES,
  TenantIsolationError,
  applyTenantScope,
} from './tenant.extension';

const ctxA = { tenantId: 1, userId: 10, role: 'OWNER', tenantSource: 'jwt' as const };
const ctxB = { tenantId: 2, userId: 20, role: 'OWNER', tenantSource: 'jwt' as const };
const platformCtx = { userId: 1, role: 'PLATFORM', isPlatform: true };

describe('tenant.extension / applyTenantScope', () => {
  it('租户级模型 findMany：自动注入 where.tenantId 且保留原条件', () => {
    const args = applyTenantScope('MemberCard', 'findMany', { where: { status: 1 } }, ctxA) as any;
    expect(args.where).toEqual({ status: 1, tenantId: 1 });
  });

  it('租户级模型 findFirst：无 where 时生成 where.tenantId', () => {
    const args = applyTenantScope('Booking', 'findFirst', {}, ctxA) as any;
    expect(args.where).toEqual({ tenantId: 1 });
  });

  it('findUnique / update / delete / count / aggregate / groupBy 都注入 where.tenantId', () => {
    for (const op of ['findUnique', 'findUniqueOrThrow', 'findFirstOrThrow', 'update', 'delete', 'count', 'aggregate', 'groupBy']) {
      const args = applyTenantScope('MemberCard', op, { where: { id: 5 } }, ctxA) as any;
      expect(args.where).toEqual({ id: 5, tenantId: 1 });
    }
  });

  it('updateMany / deleteMany 注入 where.tenantId', () => {
    const args = applyTenantScope('Booking', 'updateMany', { where: { scheduleId: 3 }, data: { status: 'CANCELLED' } }, ctxA) as any;
    expect(args.where).toEqual({ scheduleId: 3, tenantId: 1 });
    expect(args.data).toEqual({ status: 'CANCELLED' });
  });

  it('where 里已有其他租户的 tenantId → 抛 TenantIsolationError（跨租户尝试）', () => {
    expect(() =>
      applyTenantScope('MemberCard', 'findMany', { where: { tenantId: 2 } }, ctxA),
    ).toThrow(TenantIsolationError);
  });

  it('where 里已有的 tenantId 与当前一致 → 原样保留', () => {
    const args = applyTenantScope('MemberCard', 'findMany', { where: { tenantId: 1, status: 1 } }, ctxA) as any;
    expect(args.where).toEqual({ tenantId: 1, status: 1 });
  });

  it('create：自动注入 data.tenantId', () => {
    const args = applyTenantScope('MemberCard', 'create', { data: { memberId: 5 } }, ctxA) as any;
    expect(args.data).toEqual({ memberId: 5, tenantId: 1 });
  });

  it('create：data.tenantId 与当前租户不同 → 抛 TenantIsolationError', () => {
    expect(() =>
      applyTenantScope('MemberCard', 'create', { data: { tenantId: 2, memberId: 5 } }, ctxA),
    ).toThrow(TenantIsolationError);
  });

  it('createMany：data 数组逐条注入 tenantId', () => {
    const args = applyTenantScope('MemberCard', 'createMany', { data: [{ memberId: 1 }, { memberId: 2 }] }, ctxA) as any;
    expect(args.data).toEqual([
      { memberId: 1, tenantId: 1 },
      { memberId: 2, tenantId: 1 },
    ]);
  });

  it('upsert：where 与 create 两侧都注入 tenantId；update 里改 tenantId 被拒', () => {
    const args = applyTenantScope(
      'MemberCard',
      'upsert',
      { where: { id: 1 }, create: { memberId: 1 }, update: { status: 1 } },
      ctxA,
    ) as any;
    expect(args.where).toEqual({ id: 1, tenantId: 1 });
    expect(args.create).toEqual({ memberId: 1, tenantId: 1 });

    expect(() =>
      applyTenantScope(
        'MemberCard',
        'upsert',
        { where: { id: 1 }, create: { memberId: 1 }, update: { tenantId: 2 } },
        ctxA,
      ),
    ).toThrow(TenantIsolationError);
  });

  it('租户级模型在没有租户上下文时 → 抛 TenantIsolationError（fail-closed）', () => {
    expect(() => applyTenantScope('MemberCard', 'findMany', {}, undefined)).toThrow(
      TenantIsolationError,
    );
    expect(() => applyTenantScope('MemberCard', 'findMany', { where: {} }, {})).toThrow(
      TenantIsolationError,
    );
  });

  it('豁免表（平台级）不注入、无上下文也放行', () => {
    expect(PLATFORM_TABLES.has('User')).toBe(true);
    expect(applyTenantScope('User', 'findUnique', { where: { id: 1 } }, undefined)).toEqual({
      where: { id: 1 },
    });
    expect(applyTenantScope('Tenant', 'findMany', {}, ctxA)).toEqual({});
  });

  it('平台上下文（isPlatform）放行租户级模型', () => {
    const args = { where: { status: 1 } };
    expect(applyTenantScope('MemberCard', 'findMany', args, platformCtx)).toBe(args);
  });

  it('model 为空（非模型操作）原样返回', () => {
    expect(applyTenantScope(undefined, 'findMany', { where: {} }, undefined)).toEqual({ where: {} });
  });
});
