import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, Subscription } from 'rxjs';
import { parseRequiredTenantId } from '../utils/tenant-id.util';
import { ALLOW_PUBLIC_TENANT_QUERY_KEY } from '../decorators/allow-public-tenant-query.decorator';
import { runWithTenantContext, TenantContextStore } from '../context/tenant.context';

/**
 * 租户上下文拦截器（三层隔离的第二层）
 *
 * - 已登录用户：tenantId 只来自 JWT（request.user.tenantId，由 JwtStrategy 从 payload 验证后给出）。
 *   不再读取 X-Tenant-Id 请求头。
 * - 平台账号：isPlatform 上下文，不携带 tenantId。
 * - 未登录请求：仅打了 @AllowPublicTenantQuery() 的公共只读接口允许从 query.tenantId 解析；
 *   其余请求上下文为空（租户级模型的查询会被 Prisma 扩展拒绝）。
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    let store: TenantContextStore;
    let tenantId: number | undefined;

    if (user) {
      if (user.role === 'PLATFORM') {
        store = { userId: user.id, role: user.role, isPlatform: true };
      } else {
        tenantId = user.tenantId;
        if (!tenantId) {
          throw new UnauthorizedException('用户未绑定租户');
        }
        store = { tenantId, userId: user.id, role: user.role, tenantSource: 'jwt' };
      }
    } else {
      const allowPublicTenantQuery = this.reflector.getAllAndOverride<boolean>(
        ALLOW_PUBLIC_TENANT_QUERY_KEY,
        [context.getHandler(), context.getClass()],
      );

      if (allowPublicTenantQuery && request.query?.tenantId !== undefined) {
        tenantId = parseRequiredTenantId(request.query.tenantId);
        store = { tenantId, tenantSource: 'public-query' };
      } else {
        store = {};
      }
    }

    request.tenantId = tenantId;

    // 必须在 ALS 上下文内完成「订阅」——下游 handler 的 Promise 链才会继承到租户上下文
    return new Observable((subscriber) => {
      let inner: Subscription | undefined;
      runWithTenantContext(store, () => {
        inner = next.handle().subscribe(subscriber);
      });
      return inner;
    });
  }
}
