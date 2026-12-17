import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  SetMetadata,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';

export const STAFF_ROLES_KEY = 'staffRoles';

/** 标注接口允许的商家端角色（不标 = OWNER/MANAGER/FRONT_DESK 都可访问） */
export const StaffRoles = (...roles: string[]) => SetMetadata(STAFF_ROLES_KEY, roles);

const DEFAULT_STAFF_ROLES = ['OWNER', 'MANAGER', 'FRONT_DESK'];

/** 商家后台员工守卫（PRD §2.2 权限矩阵）：允许 OWNER / MANAGER / FRONT_DESK，默认三者均可，按接口用 @StaffRoles 收紧 */
@Injectable()
export class StaffAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  handleRequest(err: unknown, user: any, _info: unknown, context: ExecutionContext) {
    if (err) {
      throw err;
    }
    if (!user) {
      throw new UnauthorizedException('请先登录');
    }

    const allowed =
      this.reflector.getAllAndOverride<string[]>(STAFF_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? DEFAULT_STAFF_ROLES;

    if (!allowed.includes(user.role)) {
      throw new ForbiddenException('无权限访问');
    }

    return user;
  }
}
