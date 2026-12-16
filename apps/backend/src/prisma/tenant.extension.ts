import { Prisma } from '@prisma/client';
import { getTenantContext, TenantContextStore } from '../common/context/tenant.context';

/**
 * 租户隔离扩展（三层隔离的第三层）
 *
 * 对租户级模型的所有查询/写入自动注入 tenantId；拿不到租户上下文时直接抛错（fail-closed）。
 * 平台账号（ctx.isPlatform）与平台级表豁免注入。
 */
export const PLATFORM_TABLES: ReadonlySet<string> = new Set([
  // docs\09 §8 手术 A 的豁免清单
  'User',
  'Tenant',
  'TenantUser',
  'TenantApplication',
  'SubscriptionPlan',
  'TenantSubscription',
  'PlatformFinance',
  'PlatformAgreement',
  'SystemConfig',
  'AuditLog',
  'ThemeAudit',
  // 历史遗留：当前 schema 里没有 tenantId 列的业务模型（后续补列或走关系过滤）
  'CoachScheduleSetting',
  'CoachEarning',
  'WithdrawRecord',
]);

/** 带 where 条件的操作：自动注入 where.tenantId */
const WHERE_OPERATIONS: ReadonlySet<string> = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'update',
  'updateMany',
  'delete',
  'deleteMany',
]);

export class TenantIsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TenantIsolationError';
  }
}

function withTenantWhere(where: unknown, tenantId: number, model: string, operation: string): Record<string, unknown> {
  if (where === undefined || where === null) {
    return { tenantId };
  }
  if (typeof where !== 'object') {
    throw new TenantIsolationError(`[${model}.${operation}] where 不是对象，无法注入租户条件`);
  }

  const w = where as Record<string, unknown>;
  if (w.tenantId !== undefined && w.tenantId !== tenantId) {
    throw new TenantIsolationError(
      `[${model}.${operation}] 查询条件租户(${String(w.tenantId)})与当前租户(${tenantId})不一致，已拒绝`,
    );
  }

  return w.tenantId === tenantId ? w : { ...w, tenantId };
}

function withTenantData(data: unknown, tenantId: number, model: string, operation: string): Record<string, unknown> {
  if (data === undefined || data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new TenantIsolationError(`[${model}.${operation}] data 缺失或格式不对，无法注入 tenantId`);
  }

  const d = data as Record<string, unknown>;
  if (d.tenantId !== undefined && d.tenantId !== tenantId) {
    throw new TenantIsolationError(
      `[${model}.${operation}] 写入数据的租户(${String(d.tenantId)})与当前租户(${tenantId})不一致，已拒绝`,
    );
  }

  return d.tenantId === tenantId ? d : { ...d, tenantId };
}

/**
 * 纯函数：按模型/操作/上下文计算注入 tenantId 之后的 args。
 * 单测直接覆盖；Prisma $extends 的 $allOperations 里只做一次转发。
 */
export function applyTenantScope(
  model: string | undefined,
  operation: string,
  args: unknown,
  ctx?: TenantContextStore,
): unknown {
  if (!model || PLATFORM_TABLES.has(model)) {
    return args;
  }

  // 平台账号：跨租户查询放行（平台接口另由 PlatformAuthGuard 保护，跨租户读须写 access_log）
  if (ctx?.isPlatform) {
    return args;
  }

  const tenantId = ctx?.tenantId;
  if (!tenantId) {
    throw new TenantIsolationError(`[${model}.${operation}] 缺少租户上下文，已拒绝执行`);
  }

  if (WHERE_OPERATIONS.has(operation)) {
    const a = (args && typeof args === 'object' ? { ...(args as Record<string, unknown>) } : {}) as Record<string, unknown>;
    a.where = withTenantWhere(a.where, tenantId, model, operation);
    return a;
  }

  if (operation === 'create' || operation === 'createMany') {
    const a = (args && typeof args === 'object' ? { ...(args as Record<string, unknown>) } : {}) as Record<string, unknown>;
    if (operation === 'createMany' && Array.isArray(a.data)) {
      a.data = a.data.map((item) => withTenantData(item, tenantId, model, operation));
      return a;
    }
    a.data = withTenantData(a.data, tenantId, model, operation);
    return a;
  }

  if (operation === 'upsert') {
    const a = (args && typeof args === 'object' ? { ...(args as Record<string, unknown>) } : {}) as Record<string, unknown>;
    a.where = withTenantWhere(a.where, tenantId, model, operation);
    a.create = withTenantData(a.create, tenantId, model, operation);
    if (a.update && typeof a.update === 'object') {
      const update = a.update as Record<string, unknown>;
      if (update.tenantId !== undefined && update.tenantId !== tenantId) {
        throw new TenantIsolationError(`[${model}.${operation}] update 试图修改 tenantId，已拒绝`);
      }
    }
    return a;
  }

  return args;
}

/**
 * Prisma 查询扩展：所有模型的所有操作都先过 applyTenantScope。
 * 注意：$queryRaw / $executeRaw 不受查询扩展约束，CI 门禁（scripts/check-tenant-isolation.ts）禁止业务代码直接使用。
 */
export const tenantIsolationExtension = Prisma.defineExtension({
  name: 'tenant-isolation',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const nextArgs = applyTenantScope(model, operation, args, getTenantContext());
        return query(nextArgs as typeof args);
      },
    },
  },
});
