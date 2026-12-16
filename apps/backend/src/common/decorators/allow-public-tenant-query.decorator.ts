import { SetMetadata } from '@nestjs/common';

export const ALLOW_PUBLIC_TENANT_QUERY_KEY = 'allowPublicTenantQuery';

/**
 * 未登录公共只读接口的租户解析白名单（手术 A）。
 *
 * 打上本装饰器的 handler，在「没有登录态」时允许从 query.tenantId 解析出租户上下文；
 * 已登录请求永远只用 JWT 里的 tenantId，与本装饰器无关。
 * 只允许加在公共只读接口（theme/public、activities/public、course/public/*、settings/public/*）。
 */
export const AllowPublicTenantQuery = () => SetMetadata(ALLOW_PUBLIC_TENANT_QUERY_KEY, true);
