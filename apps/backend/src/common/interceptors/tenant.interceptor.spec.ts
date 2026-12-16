import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, firstValueFrom } from 'rxjs';
import { TenantInterceptor } from './tenant.interceptor';
import { TenantContextStore, getTenantContext } from '../context/tenant.context';
import { AllowPublicTenantQuery } from '../decorators/allow-public-tenant-query.decorator';

class PublicHandlers {
  @AllowPublicTenantQuery()
  publicOne() {}

  guarded() {}
}

function createContext(
  request: any,
  handler: any = PublicHandlers.prototype.guarded,
  cls: any = PublicHandlers,
) {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => cls,
  } as any;
}

async function runInterceptor(interceptor: TenantInterceptor, request: any, handler?: any) {
  let captured: TenantContextStore | undefined;
  const next = {
    handle: () =>
      new Observable((subscriber) => {
        captured = getTenantContext();
        subscriber.next(null);
        subscriber.complete();
      }),
  };

  await firstValueFrom(interceptor.intercept(createContext(request, handler), next as any));
  return captured;
}

describe('TenantInterceptor（手术 A：tenantId 只来自 JWT / 公开白名单）', () => {
  let interceptor: TenantInterceptor;

  beforeEach(() => {
    interceptor = new TenantInterceptor(new Reflector());
  });

  it('已登录用户：上下文 tenantId 来自 JWT，忽略 X-Tenant-Id 请求头', async () => {
    const request: any = {
      headers: { 'x-tenant-id': '999' },
      user: { id: 7, role: 'OWNER', tenantId: 3 },
    };

    const ctx = await runInterceptor(interceptor, request);

    expect(ctx).toEqual({ tenantId: 3, userId: 7, role: 'OWNER', tenantSource: 'jwt' });
    expect(request.tenantId).toBe(3);
  });

  it('已登录用户未携带 tenantId → 401（不会回退到请求头）', async () => {
    const request: any = {
      headers: { 'x-tenant-id': '3' },
      user: { id: 7, role: 'OWNER' },
    };

    await expect(runInterceptor(interceptor, request)).rejects.toThrow(UnauthorizedException);
  });

  it('平台账号：isPlatform 上下文，无 tenantId，也不读请求头', async () => {
    const request: any = {
      headers: { 'x-tenant-id': '9' },
      user: { id: 1, role: 'PLATFORM' },
    };

    const ctx = await runInterceptor(interceptor, request);

    expect(ctx).toEqual({ userId: 1, role: 'PLATFORM', isPlatform: true });
    expect(request.tenantId).toBeUndefined();
  });

  it('未登录 + 白名单接口 + query.tenantId → public-query 上下文', async () => {
    const request: any = { query: { tenantId: '5' } };

    const ctx = await runInterceptor(interceptor, request, PublicHandlers.prototype.publicOne);

    expect(ctx).toEqual({ tenantId: 5, tenantSource: 'public-query' });
    expect(request.tenantId).toBe(5);
  });

  it('未登录 + 非白名单接口 + query.tenantId → 不解析，上下文为空', async () => {
    const request: any = { query: { tenantId: '5' } };

    const ctx = await runInterceptor(interceptor, request);

    expect(ctx).toEqual({});
    expect(request.tenantId).toBeUndefined();
  });

  it('未登录 + 白名单接口 + 非法 tenantId → 400', async () => {
    const request: any = { query: { tenantId: 'abc' } };

    await expect(
      runInterceptor(interceptor, request, PublicHandlers.prototype.publicOne),
    ).rejects.toThrow(BadRequestException);
  });

  it('白名单接口同样忽略请求头 tenantId（只认 query）', async () => {
    const request: any = { headers: { 'x-tenant-id': '9' }, query: {} };

    const ctx = await runInterceptor(interceptor, request, PublicHandlers.prototype.publicOne);

    expect(ctx).toEqual({});
    expect(request.tenantId).toBeUndefined();
  });
});
