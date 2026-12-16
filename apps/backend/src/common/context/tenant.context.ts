import { AsyncLocalStorage } from 'async_hooks';

/**
 * 请求级租户上下文（三层隔离的第二层）
 *
 * - 登录后：tenantId 只来自 JWT payload（tenantSource = 'jwt'）
 * - 未登录公共接口：只有白名单接口允许从 query 解析 tenantId（tenantSource = 'public-query'）
 * - 平台账号：isPlatform = true，跨租户查询须显式走 prisma.$raw
 */
export type TenantIdSource = 'jwt' | 'public-query';

export interface TenantContextStore {
  tenantId?: number;
  userId?: number;
  role?: string;
  storeId?: number;
  isPlatform?: boolean;
  tenantSource?: TenantIdSource;
}

const storage = new AsyncLocalStorage<TenantContextStore>();

export function runWithTenantContext<T>(store: TenantContextStore, callback: () => T): T {
  return storage.run(store, callback);
}

export function getTenantContext(): TenantContextStore | undefined {
  return storage.getStore();
}

export function requireTenantId(): number {
  const ctx = storage.getStore();
  if (!ctx?.tenantId) {
    throw new Error('TENANT_CONTEXT_MISSING: 当前上下文没有 tenantId');
  }
  return ctx.tenantId;
}
