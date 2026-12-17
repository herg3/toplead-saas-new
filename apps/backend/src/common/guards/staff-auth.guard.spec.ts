import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { StaffAuthGuard, StaffRoles } from './staff-auth.guard';

class Handlers {
  @StaffRoles('OWNER', 'MANAGER')
  restricted() {}

  open() {}
}

function ctx(handler: any = Handlers.prototype.open) {
  return {
    getHandler: () => handler,
    getClass: () => Handlers,
  } as any;
}

describe('StaffAuthGuard（PRD §2.2 权限矩阵）', () => {
  const guard = new StaffAuthGuard(new Reflector());

  it('无 @StaffRoles 时 OWNER / MANAGER / FRONT_DESK 都可访问', () => {
    for (const role of ['OWNER', 'MANAGER', 'FRONT_DESK']) {
      expect(guard.handleRequest(null, { id: 1, role }, null, ctx())).toEqual({ id: 1, role });
    }
  });

  it('COACH / USER 访问商家后台接口 → Forbidden', () => {
    expect(() => guard.handleRequest(null, { id: 1, role: 'COACH' }, null, ctx())).toThrow(
      ForbiddenException,
    );
    expect(() => guard.handleRequest(null, { id: 1, role: 'USER' }, null, ctx())).toThrow(
      ForbiddenException,
    );
  });

  it('未登录 → Unauthorized', () => {
    expect(() => guard.handleRequest(null, null, null, ctx())).toThrow(UnauthorizedException);
  });

  it('@StaffRoles(OWNER, MANAGER) 限制 FRONT_DESK', () => {
    const restricted = Handlers.prototype.restricted;
    expect(guard.handleRequest(null, { id: 1, role: 'MANAGER' }, null, ctx(restricted))).toEqual({
      id: 1,
      role: 'MANAGER',
    });
    expect(() =>
      guard.handleRequest(null, { id: 1, role: 'FRONT_DESK' }, null, ctx(restricted)),
    ).toThrow(ForbiddenException);
  });
});
