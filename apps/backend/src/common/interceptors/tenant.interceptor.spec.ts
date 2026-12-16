import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { of } from 'rxjs';
import { TenantInterceptor } from './tenant.interceptor';

function createContext(request: any) {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as any;
}

describe('TenantInterceptor', () => {
  const prisma = {
    tenantUser: {
      findUnique: jest.fn(),
    },
  } as any;

  const next = {
    handle: jest.fn(() => of(null)),
  };

  let interceptor: TenantInterceptor;

  beforeEach(() => {
    jest.clearAllMocks();
    interceptor = new TenantInterceptor(prisma);
  });

  it('allows platform users to select a tenant from header', async () => {
    const request: any = {
      headers: { 'x-tenant-id': '9' },
      user: { id: 1, role: 'PLATFORM' },
    };

    await interceptor.intercept(createContext(request), next);

    expect(request.tenantId).toBe(9);
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
  });

  it('allows unauthenticated public requests to carry a valid tenant header', async () => {
    const request: any = {
      headers: { 'x-tenant-id': '5' },
    };

    await interceptor.intercept(createContext(request), next);

    expect(request.tenantId).toBe(5);
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
  });

  it('uses the bound user tenant when no header tenant is provided', async () => {
    prisma.tenantUser.findUnique.mockResolvedValue({ tenantId: 3, userId: 7 });
    const request: any = {
      headers: {},
      user: { id: 7, role: 'OWNER', tenantId: 3 },
    };

    await interceptor.intercept(createContext(request), next);

    expect(prisma.tenantUser.findUnique).toHaveBeenCalledWith({
      where: { tenantId_userId: { tenantId: 3, userId: 7 } },
    });
    expect(request.tenantId).toBe(3);
  });

  it('rejects non-platform users selecting an unbound tenant', async () => {
    prisma.tenantUser.findUnique.mockResolvedValue(null);
    const request = {
      headers: { 'x-tenant-id': '8' },
      user: { id: 7, role: 'OWNER', tenantId: 3 },
    };

    await expect(interceptor.intercept(createContext(request), next)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects malformed tenant headers before role-specific tenant checks', async () => {
    const request = {
      headers: { 'x-tenant-id': 'abc' },
      user: { id: 7, role: 'OWNER', tenantId: 3 },
    };

    await expect(interceptor.intercept(createContext(request), next)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
  });

  it('rejects repeated tenant headers to avoid ambiguous tenant context', async () => {
    const request = {
      headers: { 'x-tenant-id': ['3', '4'] },
      user: { id: 7, role: 'OWNER', tenantId: 3 },
    };

    await expect(interceptor.intercept(createContext(request), next)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
  });

  it('rejects users without any tenant binding', async () => {
    const request = {
      headers: {},
      user: { id: 7, role: 'OWNER' },
    };

    await expect(interceptor.intercept(createContext(request), next)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
