import { getTenantContext, requireTenantId, runWithTenantContext } from './tenant.context';

describe('tenant.context', () => {
  it('runWithTenantContext 在回调内可见，回调外不可见', () => {
    expect(getTenantContext()).toBeUndefined();

    const ctx = { tenantId: 7, userId: 1, role: 'OWNER', tenantSource: 'jwt' as const };
    const inner = runWithTenantContext(ctx, () => getTenantContext());

    expect(inner).toEqual(ctx);
    expect(getTenantContext()).toBeUndefined();
  });

  it('异步链路中上下文保持（await 之后仍能取到）', async () => {
    await runWithTenantContext({ tenantId: 9, tenantSource: 'jwt' }, async () => {
      await Promise.resolve();
      expect(getTenantContext()?.tenantId).toBe(9);
      expect(requireTenantId()).toBe(9);
    });
  });

  it('requireTenantId 无上下文时抛出明确错误', () => {
    expect(() => requireTenantId()).toThrow('TENANT_CONTEXT_MISSING');
  });
});
